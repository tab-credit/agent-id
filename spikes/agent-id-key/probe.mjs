// Spike: is the Agent ID handle a usable one-per-human credit key on BSC mainnet?
// Reads balanceOf and handleOf from the live Agent ID contract for three real holders and one non-holder.
// Exit 0 only if every holder has balance 1 and a distinct non-empty handle (handleOf returns the label without .ai), and the non-holder has balance 0.
const AGENT_ID = '0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F';
const RPC = process.env.BSC_RPC_URL || 'https://bsc-dataseed.bnbchain.org';
const HOLDERS = ['0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D', '0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24', '0x23eb54721e7434181dD69f312Dd1C74bb5Fe4A45'];
const NON_HOLDER = '0x000000000000000000000000000000000000dEaD';
const HANDLE_SEL = 'c50a1514'; // cast sig "handleOf(address)"
const pad = (a) => a.toLowerCase().replace('0x', '').padStart(64, '0');
const call = async (data) => {
  const r = await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to: AGENT_ID, data }, 'latest'] }) })).json();
  if (r.error) throw new Error(r.error.message);
  return r.result;
};
const balanceOf = async (a) => Number(BigInt(await call('0x70a08231' + pad(a))));
const handleOf = async (a) => {
  const h = (await call('0x' + HANDLE_SEL + pad(a))).slice(2);
  const len = parseInt(h.slice(64, 128), 16);
  return Buffer.from(h.slice(128, 128 + len * 2), 'hex').toString();
};
const rows = [];
for (const a of HOLDERS) rows.push({ a, bal: await balanceOf(a), handle: await handleOf(a) });
const nonBal = await balanceOf(NON_HOLDER);
rows.forEach((r) => console.log(r.a, 'balance', r.bal, 'handle', r.handle));
console.log(NON_HOLDER, 'balance', nonBal);
const distinct = new Set(rows.map((r) => r.handle)).size === rows.length;
const ok = rows.every((r) => r.bal === 1 && r.handle.length > 0) && distinct && nonBal === 0;
console.log(ok ? 'PASS' : 'FAIL'); process.exit(ok ? 0 : 1);
