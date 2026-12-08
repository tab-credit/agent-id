// Deployment config: Vite env first, then ../deployments/<chainId>.json when it exists at build time.
type Deployment = { rung?: string; rpc?: string; chainId?: number; exampleBorrower?: string };
const files = import.meta.glob('../../deployments/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Deployment
>;

export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 56);
const dep = Object.values(files).find((d) => d.chainId === CHAIN_ID);

// the build writes agent-brief.txt exactly when deployments/bsc.json exists (see agent-brief.mjs)
export const HAS_BRIEF = '../../deployments/bsc.json' in files;
export const RUNG = (import.meta.env.VITE_RUNG_ADDRESS || dep?.rung) as `0x${string}` | undefined;
// Only the team's own Agent ID wallet may be the example: showing a stranger's line is a wallet lookup.
export const EXAMPLE_BORROWER = (import.meta.env.VITE_EXAMPLE_BORROWER || dep?.exampleBorrower || '') as `0x${string}` | '';
export const RPC_URL: string =
  import.meta.env.VITE_RPC_URL || (CHAIN_ID === 56 ? 'https://bsc-dataseed.bnbchain.org' : dep?.rpc || 'http://127.0.0.1:8547');

export const AGENT_ID = '0x60b9262456de011f7d15a54cdd8c48baaa8b022f' as const;
export const EXPLORER = 'https://bscscan.com';
export const IS_BSC = CHAIN_ID === 56;
