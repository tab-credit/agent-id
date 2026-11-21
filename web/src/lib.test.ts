import test from 'node:test';
import assert from 'node:assert/strict';
import { claimCommand, claimPrompt, deadlineFromDate, dropState, dropSummary, parseAmount, parseHandles } from './lib.ts';

const HANDOUT = '0x28864d307E52264b26b646D19295554955b6437D';

test('claim command carries the exact selector and padded id', () => {
  const cmd = claimCommand({ chainId: 56, from: '0xabc', to: HANDOUT, id: 1 });
  assert.equal(
    cmd,
    `baw contract-call preview --binanceChainId 56 --from 0xabc --to ${HANDOUT} --value 0 --inputData 0x379607f50000000000000000000000000000000000000000000000000000000000000001 --json`,
  );
  assert.equal(claimPrompt(1), 'Use the handout skill to claim Handout drop #1');
});

test('handles: strips .ai, lowercases, dedupes, reports repeats', () => {
  const r = parseHandles('Alice.ai, bob\nbob.ai  carol.AI;');
  assert.deepEqual(r.handles, ['alice', 'bob', 'carol']);
  assert.deepEqual(r.duplicates, ['bob']);
});

test('amount parsing respects decimals and rejects zero', () => {
  assert.equal(parseAmount('1', 18), 10n ** 18n);
  assert.equal(parseAmount('0.5', 6), 500000n);
  assert.equal(parseAmount('.5', 6), 500000n);
  assert.equal(parseAmount('0.1234567', 6), undefined);
  assert.equal(parseAmount('0', 18), undefined);
  assert.equal(parseAmount('abc', 18), undefined);
  assert.equal(parseAmount('', 18), undefined);
});

test('drop state follows the contract order', () => {
  const base = { deadline: 100, maxClaims: 3, claimed: 3, reclaimed: false };
  assert.equal(dropState(base, 50), 'exhausted');
  assert.equal(dropState(base, 101), 'expired');
  assert.equal(dropState({ ...base, reclaimed: true }, 50), 'closed');
  assert.equal(dropState({ ...base, claimed: 1 }, 50), 'open');
});

test('deadline is the end of the picked local day', () => {
  const t = deadlineFromDate('2026-12-08');
  assert.ok(t);
  const d = new Date(t * 1000);
  assert.equal([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()].join('-'), '2026-11-8-23-59');
  assert.equal(deadlineFromDate('nope'), undefined);
});

test('summary matches the pre-sign sentence', () => {
  assert.equal(
    dropSummary({ total: '50', symbol: 'USDT', claims: 50, per: '1', until: 'Dec 8', named: false }),
    'You lock 50 USDT. 50 different Agent ID holders can each claim 1 USDT until Dec 8. Whatever is unclaimed returns to you after the deadline, only by calling reclaim.',
  );
});
