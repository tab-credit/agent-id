import test from 'node:test';
import assert from 'node:assert/strict';
import { ago, borrowPrompt, climbWindow, fmtUsdt, isAddr, nextLine, parseAmount, repayPrompt, rungCommand, STATUS, timeLeft, hasAmount, joinErrorText, KIND, lockedUntilFromError } from './lib.ts';
import { encodeErrorResult } from 'viem';
import { rungAbi } from './abi.ts';

test('status names mirror the contract enum order', () => {
  assert.deepEqual([...STATUS], ['CanBorrow', 'HasLoan', 'Overdue', 'Frozen', 'NoAgentId', 'PoolEmpty']);
});

test('isAddr accepts hex addresses and rejects junk', () => {
  assert.equal(isAddr('0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D'), true);
  assert.equal(isAddr('0xdf9fadb31cbbb4674811daebd49a7d920d37fe8d'), true);
  assert.equal(isAddr('0x123'), false);
  assert.equal(isAddr('hello'), false);
  assert.equal(isAddr(''), false);
});

test('fmtUsdt trims trailing zeros', () => {
  assert.equal(fmtUsdt(10n ** 18n), '1');
  assert.equal(fmtUsdt(1500000000000000000n), '1.5');
  assert.equal(fmtUsdt(0n), '0');
  assert.equal(fmtUsdt(1234567890123456789n), '1.2345');
  assert.equal(fmtUsdt(297000000000000000001n), '297');
});

test('parseAmount respects decimals and rejects zero', () => {
  assert.equal(parseAmount('1', 18), 10n ** 18n);
  assert.equal(parseAmount('0.5', 6), 500000n);
  assert.equal(parseAmount('.5', 6), 500000n);
  assert.equal(parseAmount('4', 18), 4n * 10n ** 18n);
  assert.equal(parseAmount('0.0000000000000000001', 18), undefined);
  assert.equal(parseAmount('0', 18), undefined);
  assert.equal(parseAmount('abc', 18), undefined);
  assert.equal(parseAmount('', 18), undefined);
});

test('nextLine doubles up to the 4 USDT cap', () => {
  const U = 10n ** 18n;
  assert.equal(nextLine(U), 2n * U);
  assert.equal(nextLine(2n * U), 4n * U);
  assert.equal(nextLine(4n * U), 4n * U);
});

test('timeLeft counts down to the deadline', () => {
  const now = 1_000_000;
  assert.equal(timeLeft(now + 7200, now), '2h 0m left');
  assert.equal(timeLeft(now + 90000, now), '1d 1h left');
  assert.equal(timeLeft(now - 1, now), 'past due');
});

test('ago formats recent timestamps', () => {
  const now = 1_000_000;
  assert.equal(ago(now, now), 'just now');
  assert.equal(ago(now - 300, now), '5m ago');
  assert.equal(ago(now - 7200, now), '2h ago');
  assert.equal(ago(now - 200000, now), '2d ago');
});

test('agent prompts and CLI commands are exact', () => {
  const addr = '0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D';
  assert.equal(borrowPrompt(addr), `Use the rung skill to check my credit line and borrow USDT on BNB Chain for wallet ${addr}`);
  assert.equal(repayPrompt(addr), `Use the rung skill to repay my Rung loan on BNB Chain for wallet ${addr}`);
  assert.equal(rungCommand('borrow 1 --from 0xabc'), 'node skill/rung/scripts/rung.mjs borrow 1 --from 0xabc');
});

test('climbWindow opens 24h after borrow and closes at the due time', () => {
  const dueAt = 1_000_000 + 72 * 3600;
  const w = climbWindow(dueAt);
  assert.equal(w.after, dueAt - 48 * 3600);
  assert.equal(w.before, dueAt);
});

test('feed kinds mirror the contract enum order and joins carry no amount', () => {
  assert.deepEqual([...KIND], ['Borrowed', 'RepaidOnTime', 'RepaidLate', 'WrittenOff', 'Joined']);
  assert.equal(hasAmount('Joined'), false);
  assert.equal(hasAmount('Borrowed'), true);
});

test('Rung reverts decode from a viem error chain', () => {
  const wrap = (data: string) => ({ cause: { cause: { data } } });
  assert.match(joinErrorText(wrap(encodeErrorResult({ abi: rungAbi, errorName: 'HandleFrozen' }))) ?? '', /frozen/);
  assert.match(joinErrorText(wrap(encodeErrorResult({ abi: rungAbi, errorName: 'AlreadyJoined' }))) ?? '', /already joined/);
  assert.equal(joinErrorText(new Error('user rejected')), undefined);
  assert.equal(lockedUntilFromError(wrap(encodeErrorResult({ abi: rungAbi, errorName: 'Locked', args: [123n] }))), 123n);
  assert.equal(lockedUntilFromError(wrap(encodeErrorResult({ abi: rungAbi, errorName: 'NoLoan' }))), undefined);
});
