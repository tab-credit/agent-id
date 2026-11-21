// Deployment config: Vite env first, then ../deployments/bsc.json when it exists at build time.
type Deployment = { handout?: string; rpc?: string; chainId?: number };
const files = import.meta.glob('../../deployments/bsc.json', { eager: true, import: 'default' });
const dep = Object.values(files)[0] as Deployment | undefined;

export const HANDOUT = (import.meta.env.VITE_HANDOUT_ADDRESS || dep?.handout) as `0x${string}` | undefined;
export const RPC_URL: string = import.meta.env.VITE_RPC_URL || dep?.rpc || 'https://bsc-dataseed.bnbchain.org';
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || dep?.chainId || 56);

export const AGENT_ID = '0x60b9262456de011f7d15a54cdd8c48baaa8b022f' as const;
export const NATIVE = '0x0000000000000000000000000000000000000000' as const;
export const EXPLORER = 'https://bscscan.com';
export const IS_BSC = CHAIN_ID === 56;

export const PRESET_TOKENS = [
  { label: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955' },
  { label: 'USDC', address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d' },
] as const;
