import { createPublicClient, defineChain, http, type Address } from 'viem';
import { bsc } from 'viem/chains';
import { CHAIN_ID, RPC_URL } from './config.ts';

const MULTICALL3 = '0xcA11bde05977b3631167028862bE2a173976CA11' as const;

export const chain =
  CHAIN_ID === 56
    ? { ...bsc, rpcUrls: { default: { http: [RPC_URL] } } }
    : defineChain({
        id: CHAIN_ID,
        name: 'Preview network',
        nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
        rpcUrls: { default: { http: [RPC_URL] } },
        contracts: { multicall3: { address: MULTICALL3 } },
      });

export const client = createPublicClient({ chain, transport: http(RPC_URL), batch: { multicall: true } });

export type Hex = `0x${string}`;
export type { Address };
