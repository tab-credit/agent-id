// Pilot arithmetic, kept free of I/O so it can be tested. The pilot bar: if fewer than 30% of loans
// are repaid on time, FIRST_LINE drops to 0.25 USDT before launch (research/RUNG-SPEC.md).
export const BAR_PERCENT = 30;

// loans issued and loans repaid on time are the pool's own counters. A loan still open counts as not yet
// repaid, so the rate is a floor until every loan has settled.
export function onTimeRate(repaidOnTime, loans) {
  const r = BigInt(repaidOnTime), l = BigInt(loans);
  if (l === 0n) return { percent: null, meetsBar: null };
  return { percent: Number((r * 1000n) / l) / 10, meetsBar: r * 100n >= l * BigInt(BAR_PERCENT) };
}

export const verdict = ({ meetsBar }) =>
  meetsBar === null ? "no loans yet" : meetsBar ? `bar met (${BAR_PERCENT}%)` : `BELOW the ${BAR_PERCENT}% bar: drop FIRST_LINE to 0.25 USDT before launch`;

// A Registered(bytes32 indexed, address indexed, string) log is an owner mint when the transaction that
// emitted it was sent by the Agent ID owner key. A holder registering themselves sends their own tx.
export function ownerMint(log, txFrom, owner) {
  if (txFrom.toLowerCase() !== owner.toLowerCase()) return null;
  const len = Number(BigInt("0x" + log.data.slice(2 + 64, 2 + 128)));
  return {
    block: parseInt(log.blockNumber, 16),
    address: "0x" + log.topics[2].slice(26),
    handle: Buffer.from(log.data.slice(2 + 128, 2 + 128 + len * 2), "hex").toString("utf8"),
  };
}
