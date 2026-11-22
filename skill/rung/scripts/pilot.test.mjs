import { test } from "node:test";
import assert from "node:assert/strict";
import { onTimeRate, verdict, adminMint, ADMIN_REGISTERED_TOPIC } from "./pilot.mjs";

test("no loans has no rate and no verdict on the bar", () => {
  assert.deepEqual(onTimeRate(0, 0), { percent: null, meetsBar: null });
  assert.equal(verdict(onTimeRate(0, 0)), "no loans yet");
});
test("1 of 3 is 33.3% and clears the 30% bar", () => {
  assert.deepEqual(onTimeRate(1, 3), { percent: 33.3, meetsBar: true });
});
test("exactly 30% clears the bar, one loan under does not", () => {
  assert.equal(onTimeRate(3, 10).meetsBar, true);
  assert.equal(onTimeRate(2, 10).meetsBar, false);
  assert.equal(onTimeRate(29, 100).meetsBar, false);
});
test("a miss says what to do", () => {
  assert.match(verdict(onTimeRate(0, 5)), /0\.25 USDT/);
});
test("accepts the bigint counters the CLI reads from the pool", () => {
  assert.equal(onTimeRate(1n, 3n).percent, 33.3);
});

// A real AdminRegistered log: the verified HandleRegistry bytecode forked from BSC mainnet, adminRegister("pilotfresh1", 0xf2e5) sent by the owner key.
const LOG = {"topics":["0x30eec1fe44831cb1c3184c97424b7cc3ce97a1140c19f9e7bcb591019d215976","0xdae2325d92a872ed8cb2674b24d41c6b6cd82290db0c01ba67a3318b73bcd831","0x000000000000000000000000000000000000000000000000000000000000f2e5"],"data":"0x0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000b70696c6f74667265736831000000000000000000000000000000000000000000","blockNumber":"0x80cf8d4"};

test("the AdminRegistered topic is the one the log carries", () => {
  assert.equal(LOG.topics[0], ADMIN_REGISTERED_TOPIC);
});
test("an owner mint decodes to block, wallet and handle", () => {
  assert.deepEqual(adminMint(LOG), { block: 0x80cf8d4, address: "0x000000000000000000000000000000000000f2e5", handle: "pilotfresh1" });
});
