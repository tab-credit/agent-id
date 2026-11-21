// Probes BEP-706 precompile 0x70 (ms block time) on BSC mainnet and Chapel via eth_call.
// Exit 0 only when the result matches the activation state the release notes describe.
const P = '0x0000000000000000000000000000000000000070';
const nets = { mainnet: 'https://bsc-dataseed.bnbchain.org', chapel: 'https://data-seed-prebsc-1-s1.bnbchain.org:8545' };
const rpc = async (u, method, params) => (await (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json());
const out = {};
for (const [n, u] of Object.entries(nets)) {
  const blk = await rpc(u, 'eth_getBlockByNumber', ['latest', false]);
  const call = await rpc(u, 'eth_call', [{ to: P, data: '0x' }, 'latest']);
  const res = call.result ?? '0x';
  out[n] = { blockSeconds: parseInt(blk.result.timestamp, 16), precompileReturn: res, ms: res.length > 2 ? Number(BigInt(res)) : null, err: call.error?.message };
  console.log(n, JSON.stringify(out[n]));
}
const live = (o) => o.ms !== null && Math.floor(o.ms / 1000) >= o.blockSeconds - 5 && Math.floor(o.ms / 1000) <= o.blockSeconds + 5;
console.log('mainnet live:', live(out.mainnet), '| chapel live:', live(out.chapel));
// Jenner activates mainnet 2026-12-08 02:30 UTC (v1.8.2). Before that mainnet must NOT answer; chapel (v1.8.1) should.
const before = Date.now() < Date.UTC(2026, 11, 8, 2, 30);
const ok = before ? (!live(out.mainnet)) : live(out.mainnet);
console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
