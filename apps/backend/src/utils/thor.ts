import { ADMIN_PRIVATE_KEY, NETWORK_URL } from '../config';
import { HttpClient, ThorClient, VeChainPrivateKeySigner, VeChainProvider } from '@vechain/sdk-network';
import { VECARE_SOL_ABI, config } from '@repo/config-contract';

export const thor = new ThorClient(new HttpClient(NETWORK_URL), {
  isPollingEnabled: false,
});

function tryBuildSigner() {
  // Support Buffer (mnemonic), Uint8Array, or hex string (.env)
  const raw = ADMIN_PRIVATE_KEY;
  if (!raw) return undefined;

  try {
    const keyBuf =
      Buffer.isBuffer(raw)
        ? raw
        : typeof raw === 'string'
          ? Buffer.from(raw.replace(/^0x/, ''), 'hex')
          : Buffer.from(raw as Uint8Array);

    // secp256k1 private key must be 32 bytes
    if (keyBuf.length !== 32) return undefined;

    return new VeChainPrivateKeySigner(keyBuf, new VeChainProvider(thor));
  } catch {
    return undefined;
  }
}

const signer = tryBuildSigner();

/** For read-only calls (campaign list, getCampaign) - no signer; avoids 0x response on some RPCs */
export const veCareContractReadOnly = thor.contracts.load(config.VECARE_CONTRACT_ADDRESS, VECARE_SOL_ABI);

/** For transactions (create campaign, verify, etc.) - requires signer */
export function getVeCareContractForTx() {
  if (!signer) {
    throw new Error(
      'Admin signing key is not configured. Set ADMIN_PRIVATE_KEY (0x + 64 hex chars) or ADMIN_MNEMONIC in your backend .env.*.local file.',
    );
  }
  return thor.contracts.load(config.VECARE_CONTRACT_ADDRESS, VECARE_SOL_ABI, signer);
}
