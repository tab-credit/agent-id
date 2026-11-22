#!/usr/bin/env bash
# Drives the real web app in the Brave "deepsurge" profile at 390px against the final state of scripts/e2e-fork.sh
# (holder A: overdue open loan, line 2 USDT, repaid on time once; holder B: frozen after the write-off) and fails
# when a page shows something the chain does not say, or overflows sideways. Opens its own tabs and closes them.
# WEB_DIR=<dir> runs another checkout of web/ (to prove the script goes red on an older build).
set -euo pipefail
export FOUNDRY_DISABLE_NIGHTLY_WARNING=1
cd "$(dirname "$0")/.."
ROOT=$(pwd)
PORT=${PORT:-8560}
WEB_PORT=${WEB_PORT:-5211}
WEB_DIR=${WEB_DIR:-$ROOT/web}
RPC=http://127.0.0.1:$PORT
HOLDER_A=0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D
HOLDER_B=0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24
AGENT_ID=0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F
mkdir -p /tmp/e2e-web-shots
cp deployments/31337.json /tmp/e2e-web-deploy.bak
cleanup() { kill ${VITE:-} ${FORK:-} 2>/dev/null || true; cp /tmp/e2e-web-deploy.bak deployments/31337.json; }
trap cleanup EXIT
fails=0
bad() { echo "FAIL: $*"; fails=$((fails + 1)); }
ok() { echo "PASS: $*"; }

KEEP_END=1 PORT=$PORT ./scripts/e2e-fork.sh > /tmp/e2e-web-fork.txt 2>&1 &
FORK=$!
for _ in $(seq 1 240); do grep -q FORK_READY /tmp/e2e-web-fork.txt 2>/dev/null && break; kill -0 $FORK 2>/dev/null || { tail -5 /tmp/e2e-web-fork.txt; echo "FAIL: e2e-fork.sh ended before the fork was ready"; exit 1; }; sleep 1; done
grep -q FORK_READY /tmp/e2e-web-fork.txt || { echo "FAIL: fork never became ready"; exit 1; }
RUNG=$(sed -n 's/^RUNG_ADDRESS=//p' /tmp/e2e-web-fork.txt | tail -1)
HANDLE_A=$(cast call --rpc-url $RPC $AGENT_ID 'handleOf(address)(string)' $HOLDER_A | tr -d '"')
HANDLE_B=$(cast call --rpc-url $RPC $AGENT_ID 'handleOf(address)(string)' $HOLDER_B | tr -d '"')
echo "fork $RPC, Rung $RUNG, A=$HANDLE_A.ai B=$HANDLE_B.ai"

(cd "$WEB_DIR" && VITE_RUNG_ADDRESS=$RUNG VITE_RPC_URL=$RPC VITE_CHAIN_ID=31337 exec npx vite --port $WEB_PORT --strictPort > /tmp/e2e-web-vite.log 2>&1) &
VITE=$!
for _ in $(seq 1 60); do curl -sf -o /dev/null http://localhost:$WEB_PORT/ && break; sleep 1; done
curl -sf -o /dev/null http://localhost:$WEB_PORT/ || { echo "FAIL: web app did not start"; tail -5 /tmp/e2e-web-vite.log; exit 1; }

# page <route>: page text with newlines as " | ", then the page's scrollWidth on the last line
page() {
  bh-multi run deepsurge "tid=new_tab('http://localhost:$WEB_PORT/#/$1'); switch_tab(tid); cdp('Emulation.setDeviceMetricsOverride', width=390, height=844, deviceScaleFactor=1, mobile=True); wait_for_load(); import time; time.sleep(7); import json; print('@@' + json.dumps({'t': js('document.body.innerText'), 'w': js('document.documentElement.scrollWidth')})); capture_screenshot('/tmp/e2e-web-shots/live-' + '$1'.replace('/', '-').replace('?', '-').replace('=', '-')[:40] + '.png'); cdp('Emulation.clearDeviceMetricsOverride'); cdp('Target.closeTarget', targetId=tid)" \
    | sed -n 's/^.*@@//p' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s);console.log(j.t.replace(/\n+/g,' | '));console.log(j.w)})"
}
# check <route> <name> <needle...>: every needle must appear; width must fit 390; no dust decimals
check() {
  local route=$1 name=$2; shift 2
  local out text width
  out=$(page "$route") || { bad "$name: browser read failed"; return; }
  text=$(echo "$out" | sed '$d'); width=$(echo "$out" | tail -1)
  for n in "$@"; do
    case "$n" in
      '!'*) if echo "$text" | grep -qF -- "${n#!}"; then bad "$name shows '${n#!}'"; else ok "$name does not show '${n#!}'"; fi ;;
      *) if echo "$text" | grep -qF -- "$n"; then ok "$name shows '$n'"; else bad "$name is missing '$n'"; fi ;;
    esac
  done
  if [ "$width" -le 390 ]; then ok "$name fits 390px (scrollWidth $width)"; else bad "$name overflows sideways: scrollWidth $width > 390"; fi
  if echo "$text" | grep -qE '[0-9]\.[0-9]{5,}'; then bad "$name shows dust decimals"; else ok "$name shows no dust decimals"; fi
}

check "check?a=$HOLDER_A" "/check borrower A" "$HANDLE_A.ai" "OVERDUE" "CREDIT LINE | 2 USDT" "REPAID ON TIME | 1x" "Open loan | Principal | 2 USDT" "past due" "!left"
check "check?a=$HOLDER_B" "/check defaulter B" "$HANDLE_B.ai" "FROZEN" "CREDIT LINE | 1 USDT" "REPAID ON TIME | 0x" "the handle cannot move to another wallet"
check "feed" "/feed" "$HANDLE_B.ai written off" "$HANDLE_A.ai repaid on time" "$HANDLE_A.ai borrowed | 2 USDT" "5 events on chain" "wallet addresses are never shown"
check "" "/" "3 loans made" "1 repaid on time" "1 written off" "POOL NAV | 297 USDT" "· read"
check "back" "/back" "POOL NAV"

[ "$fails" -eq 0 ] && echo "E2E WEB PASS" || { echo "E2E WEB FAIL ($fails)"; exit 1; }
