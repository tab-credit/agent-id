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

// HandleRegistry (the Agent ID contract, verified source): the owner key mints a handle to any address that has
// none with adminRegister(handle, to), which emits AdminRegistered, not Registered. Holders register
// themselves with register(handle, deadline, sig), signed by `signer`, and emit Registered. The owner can also
// rotate the signer (SignerChanged). Those two owner-only events are the fresh-handle risk.
export const ADMIN_REGISTERED_TOPIC = "0x30eec1fe44831cb1c3184c97424b7cc3ce97a1140c19f9e7bcb591019d215976";
export const SIGNER_CHANGED_TOPIC = "0x5719a5656c5cfdaafa148ecf366fd3b0a7fae06449ce2a46225977fb7417e29d";

// AdminRegistered(bytes32 indexed labelhash, address indexed owner, string handle)
export function adminMint(log) {
  const len = Number(BigInt("0x" + log.data.slice(2 + 64, 2 + 128)));
  return {
    block: parseInt(log.blockNumber, 16),
    address: "0x" + log.topics[2].slice(26),
    handle: Buffer.from(log.data.slice(2 + 128, 2 + 128 + len * 2), "hex").toString("utf8"),
  };
}
