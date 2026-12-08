import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodeFunctionData, parseAbi } from 'viem';
import { agentBrief, agentBriefPlugin } from './agent-brief.mjs';

const dep = {
  chainId: 56,
  rung: '0x1111111111111111111111111111111111111111',
  usdt: '0x55d398326f99059fF775485246999027B3197955',
  agentId: '0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F',
};
const abi = parseAbi(['function join()', 'function borrow(uint256)', 'function repay()', 'function approve(address,uint256)']);
const data = (functionName, args) => encodeFunctionData({ abi, functionName, args });

test('brief carries the viem-encoded calldata for join, borrow, approve and repay, to the deployed addresses', () => {
  const calls = [...agentBrief(dep).matchAll(/--binanceChainId 56 --from "\$WALLET" --to (\S+) --value 0 --inputData (\S+) --json/g)].map((m) => [m[1], m[2]]);
  const usdt = dep.usdt.toLowerCase();
  assert.deepEqual(calls, [
    [dep.rung, data('join')],
    [dep.rung, data('borrow', [10n ** 18n])],
    [usdt, data('approve', [dep.rung, 10n ** 18n])],
    [dep.rung, data('repay')],
  ]);
});

test('brief refuses a deployment without a real address', () => {
  assert.throws(() => agentBrief({ ...dep, rung: undefined }));
  assert.throws(() => agentBrief({ ...dep, rung: '0x0000000000000000000000000000000000000000' }));
});

test('the build emits the brief only when the deployment file exists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'brief-'));
  const emitted = [];
  const run = (file) => agentBriefPlugin(file).generateBundle.call({ emitFile: (f) => emitted.push(f.fileName) });
  run(join(dir, 'bsc.json'));
  assert.deepEqual(emitted, []);
  writeFileSync(join(dir, 'bsc.json'), JSON.stringify(dep));
  run(join(dir, 'bsc.json'));
  assert.deepEqual(emitted, ['agent-brief.txt']);
});
