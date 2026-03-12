import 'reflect-metadata';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import hpp from 'hpp';
import morgan from 'morgan';
import swaggerJSDoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { NODE_ENV, PORT, LOG_FORMAT, MAX_FILE_SIZE } from '@config';
import { Routes } from '@interfaces/routes.interface';
import { ErrorMiddleware } from '@middlewares/error.middleware';
import { logger, stream } from '@utils/logger';
import bodyParser from 'body-parser';
import type { Server } from 'http';

export class App {
  public app: express.Application;
  public env: string;
  public port: string | number;

  constructor(routes: Routes[]) {
    this.app = express();
    this.env = NODE_ENV || 'development';
    this.port = PORT || 3000;

    this.initializeLimits();
    this.initializeMiddlewares();
    this.initializeRoutes(routes);
    this.initializeSwagger();
    this.initializeErrorHandling();
  }

  public listen() {
    const requestedPort = Number(this.port);
    const startingPort = Number.isFinite(requestedPort) ? requestedPort : 3000;

    const tryListen = (port: number, attempt: number): Promise<Server> => {
      return new Promise((resolve, reject) => {
        const server = this.app
          .listen(port, () => resolve(server))
          .on('error', (err: NodeJS.ErrnoException) => {
            // In dev, if the port is taken (e.g. another nodemon instance), try the next port.
            if (err.code === 'EADDRINUSE' && this.env === 'development' && attempt < 10) {
              resolve(tryListen(port + 1, attempt + 1) as unknown as Server);
              return;
            }
            reject(err);
          });
      });
    };

    void tryListen(startingPort, 0)
      .then(server => {
        const addr = server.address();
        const actualPort = typeof addr === 'object' && addr ? addr.port : startingPort;
        this.port = actualPort;
        logger.info(`=================================`);
        logger.info(`======= ENV: ${this.env} =======`);
        logger.info(`🚀 App listening on the port ${this.port}`);
        logger.info(`=================================`);
      })
      .catch(err => {
        throw err;
      });
  }

  public getServer() {
    return this.app;
  }

  private initializeMiddlewares() {
    this.app.use(morgan(LOG_FORMAT, { stream }));
    this.app.use(cors({ origin: true, credentials: true }));
    this.app.use(hpp());
    this.app.use(helmet());
    this.app.use(compression());
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
    this.app.use(cookieParser());
  }

  private initializeRoutes(routes: Routes[]) {
    routes.forEach(route => {
      this.app.use('/', route.router);
    });
  }

  private initializeSwagger() {
    const options = {
      swaggerDefinition: {
        info: {
          title: 'REST API',
          version: '1.0.0',
          description: 'Example docs',
        },
      },
      apis: ['swagger.yaml'],
    };

    const specs = swaggerJSDoc(options);
    this.app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(specs));
  }

  private initializeErrorHandling() {
    this.app.use(ErrorMiddleware);
  }

  private initializeLimits() {
    this.app.use(bodyParser.json({ limit: MAX_FILE_SIZE }));
    this.app.use(bodyParser.urlencoded({ limit: MAX_FILE_SIZE, extended: true, parameterLimit: 50000 }));
  }
}
