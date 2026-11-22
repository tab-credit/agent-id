import { test } from "node:test";
import assert from "node:assert/strict";
import { onTimeRate, verdict, ownerMint } from "./pilot.mjs";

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

// A real Registered log from BSC block 135043841 (tx 0x00e8e855...): the registrant sent it themselves.
const LOG = {"topics":["0x663d34a86c6277aafbd5c6912c96cc5df091e6702ea3ea91b8f378adcbd8a5e5","0x450082b1ddeae3bf8ee36a62ea8f293b75cb8029aecbd88840c7c0e00a4fc0bf","0x00000000000000000000000000f6f3a443a4bafd6225fba044e917dc51d79099"],"data":"0x000000000000000000000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000000066d616e696b380000000000000000000000000000000000000000000000000000","blockNumber":"0x80c9b01"};
const OWNER = "0x457C1fd14750c6c30886A2f2B57F1eF44B095882";
const REGISTRANT = "0x00f6f3a443a4bafd6225fba044e917dc51d79099";

test("a self-registration is not an owner mint", () => {
  assert.equal(ownerMint(LOG, REGISTRANT, OWNER), null);
});
test("the same log sent by the owner key is flagged, with handle, holder and block", () => {
  assert.deepEqual(ownerMint(LOG, OWNER.toLowerCase(), OWNER), { block: 0x80c9b01, address: REGISTRANT, handle: "manik8" });
});
