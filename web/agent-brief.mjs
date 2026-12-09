// agent-brief.txt: the exact Agentic Wallet commands for join, borrow and repay, generated from a deployment
// file at build time. No deployment file, no brief. CLI: node agent-brief.mjs <deployment.json>
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const word = (hex) => hex.padStart(64, '0');
const ONE_USDT = word((10n ** 18n).toString(16));

export function agentBrief(dep) {
  const addr = (key) => {
    const v = dep[key];
    if (!/^0x[0-9a-fA-F]{40}$/.test(v ?? '') || /^0x0{40}$/.test(v)) throw new Error(`deployment has no ${key} address`);
    return v.toLowerCase();
  };
  const rung = addr('rung');
  const usdt = addr('usdt');
  const agentId = addr('agentId');
  const preview = (to, data) =>
    `baw contract-call preview --binanceChainId ${dep.chainId} --from "$WALLET" --to ${to} --value 0 --inputData ${data} --json`;
  return `Tab: credit for Agent ID holders on BNB Chain (chain id ${dep.chainId})

Tab contract: ${rung}
Agent ID contract: ${agentId}
USDT: ${usdt}

Rules for the agent
- WALLET is your user's own BSC address, from: baw wallet address --json
- The wallet must hold an Agent ID (baw wallet agent-id --json) and have Developer Mode on (baw wallet settings --json).
- For every transaction: run the preview, show the user parsedTx, balanceChanges and risks, and ask them to confirm
  that exact transaction. Only on a clear yes run:
  baw contract-call execute --requestId <requestId from that preview> --json

1. Join Tab (free: gas only, no funds move, no debt, once per Agent ID)
${preview(rung, '0xb688a363')}

2. Open my tab: borrow 1 USDT (the first line). This is a debt: no fee, due in 72 hours. Hold it a day and settle on time and
   the tab doubles. A tab that is never settled on time stays on the board and freezes the Agent ID for good. Say this to the user before they confirm.
${preview(rung, '0xc5ebeaec' + ONE_USDT)}

3. Settle my tab (a 1 USDT tab): two transactions, each previewed and confirmed. Preview the second after the first lands.
   a. approve exactly 1 USDT
${preview(usdt, '0x095ea7b3' + word(rung.slice(2)) + ONE_USDT)}
   b. repay
${preview(rung, '0x402d8883')}

For any other amount, and to read a line or a due time, use the tab skill (skill/tab), which builds each call
from the chain, for example Check my tab: node skill/tab/scripts/tab.mjs status --for "$WALLET" --json
`;
}

/** Vite plugin: emits agent-brief.txt at the site root when the deployment file exists. */
export const agentBriefPlugin = (file) => ({
  name: 'tab-agent-brief',
  generateBundle() {
    if (!existsSync(file)) return;
    this.emitFile({ type: 'asset', fileName: 'agent-brief.txt', source: agentBrief(JSON.parse(readFileSync(file, 'utf8'))) });
  },
});

if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(agentBrief(JSON.parse(readFileSync(process.argv[2], 'utf8'))));
