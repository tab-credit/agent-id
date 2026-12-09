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
echo "fork $RPC, Tab $RUNG, A=$HANDLE_A.ai B=$HANDLE_B.ai"

(cd "$WEB_DIR" && VITE_RUNG_ADDRESS=$RUNG VITE_RPC_URL=$RPC VITE_CHAIN_ID=31337 exec npx vite --port $WEB_PORT --strictPort > /tmp/e2e-web-vite.log 2>&1) &
VITE=$!
for _ in $(seq 1 60); do curl -sf -o /dev/null http://localhost:$WEB_PORT/ && break; sleep 1; done
curl -sf -o /dev/null http://localhost:$WEB_PORT/ || { echo "FAIL: web app did not start"; tail -5 /tmp/e2e-web-vite.log; exit 1; }

# every browser step runs in its own tab with its own CDP session: others use the same profile at the same time,
# and the shared "current tab" can move under a script
PIN="tid=cdp('Target.createTarget', url='about:blank')['targetId']; import sys; sys.modules[cdp.__module__]._PINNED_SESSION=cdp('Target.attachToTarget', targetId=tid, flatten=True)['sessionId']; cdp('Page.enable');"
# page <route>: page text with newlines as " | ", then the page's scrollWidth on the last line
page() {
  bh-multi run deepsurge "$PIN cdp('Emulation.setDeviceMetricsOverride', width=390, height=844, deviceScaleFactor=1, mobile=True); cdp('Page.navigate', url='http://localhost:$WEB_PORT/#/$1'); import time; time.sleep(8); import json; print('@@' + json.dumps({'t': js('document.body.innerText'), 'w': js('document.documentElement.scrollWidth')})); capture_screenshot('/tmp/e2e-web-shots/live-' + '$1'.replace('/', '-').replace('?', '-').replace('=', '-')[:40] + '.png'); cdp('Emulation.clearDeviceMetricsOverride'); cdp('Target.closeTarget', targetId=tid)" \
    | sed -n 's/^.*@@//p' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const j=JSON.parse(s);console.log(j.t.replace(/\u00a0/g,' ').replace(/\n+/g,' | '));console.log(j.w)})"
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

check "check?a=$HOLDER_A" "/check borrower A" "$HANDLE_A.ai" "Overdue" "Credit line | 2 USDT" "Settled on time | 1x" "Due | past due | Open: 2 USDT" "!left"
check "check?a=$HOLDER_B" "/check defaulter B" "$HANDLE_B.ai" "Frozen" "Credit line | 1 USDT" "Settled on time | 0x" "the handle cannot move to another wallet"
check "feed" "/feed" "$HANDLE_B.ai | Written off" "$HANDLE_A.ai | Settled" "$HANDLE_A.ai | Opened | 2 USDT" "8 events on chain" "$HANDLE_A.ai | Joined" "wallet addresses are never shown"
check "" "/" "Agent IDs on Tab | 3 / 30" "Join Tab" "Live activity" "$HANDLE_A.ai | Opened" "1 of 3 tabs" "Block "
check "back" "/back" "Pool value (USDT) | 297" "Supplied USDT funds loans; defaults reduce the pool. No yield."

# The Join button, pressed for real: a browser wallet stub that forwards to the fork, where the account is impersonated.
# join_as <address>: loads the home page with that wallet, presses Join Tab, prints the page text
join_as() {
  cast rpc --rpc-url $RPC anvil_impersonateAccount "$1" >/dev/null
  # setBalance reads the account upstream first, and public fork RPCs rate limit: retry, never click without gas
  for i in 1 2 3 4 5 6; do cast rpc --rpc-url $RPC anvil_setBalance "$1" 0x8AC7230489E80000 >/dev/null 2>&1 && break; [ $i = 6 ] && { echo "could not give $1 gas on the fork" >&2; return 1; }; sleep 15; done
  # deepsurge carries a real wallet extension: the stub is pinned so nothing can replace it, and the button is
  # pressed only when window.ethereum is the stub
  local stub="Object.defineProperty(window,'ethereum',{configurable:false,get:()=>window.__stub,set(){}});window.__stub={__stub:true,on(){},request:async({method,params})=>{if(method==='eth_requestAccounts'||method==='eth_accounts')return['$1'];const r=await fetch('$RPC',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params:params||[]})});const j=await r.json();if(j.error)throw Object.assign(new Error(j.error.message),j.error);return j.result}}"
  bh-multi run deepsurge "$PIN cdp('Emulation.setDeviceMetricsOverride', width=390, height=844, deviceScaleFactor=1, mobile=True); cdp('Page.addScriptToEvaluateOnNewDocument', source=\"\"\"$stub\"\"\"); cdp('Page.navigate', url='http://localhost:$WEB_PORT/#/'); import time, json; time.sleep(7); js(\"window.ethereum?.__stub && [...document.querySelectorAll('button')].find(b=>b.textContent==='Join Tab').click()\"); time.sleep(8); print('@@' + json.dumps(js('document.body.innerText'))); js(\"document.getElementById('join-h').scrollIntoView()\"); capture_screenshot('/tmp/e2e-web-shots/join-$1.png'); cdp('Emulation.clearDeviceMetricsOverride'); cdp('Target.closeTarget', targetId=tid)" \
    | sed -n 's/^.*@@//p' | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).replace(/\n+/g,' | ')))"
}
rung_call() { cast call --rpc-url $RPC $RUNG "$@" | awk '{print $1}'; }
FRESH=0x000000000000000000000000000000000000f2e5 # holds the handle the e2e had the registry owner mint; never joined
[ "$(rung_call 'joinedOf(address)(bool)' $FRESH)" = false ] && ok "fresh Agent ID has not joined before the click" || bad "fresh wallet already joined"
text=$(join_as $FRESH) || bad "browser join run failed"
for n in "Joined. Your Agent ID is on Tab." "4 / 30" "pilotfresh1.ai | Joined"; do
  if echo "$text" | grep -qF -- "$n"; then ok "after pressing Join the page shows '$n'"; else bad "after pressing Join the page is missing '$n'"; fi
done
[ "$(rung_call 'joinedOf(address)(bool)' $FRESH)" = true ] && ok "chain: the click joined that Agent ID" || bad "chain: the Agent ID is not joined after the click"
[ "$(rung_call 'distinctHandles()(uint256)')" = 4 ] && ok "chain: distinctHandles is 4" || bad "chain: distinctHandles is not 4"
BEFORE=$(rung_call 'distinctHandles()(uint256)')
text=$(join_as $HOLDER_B) || bad "browser join run failed (frozen)"
if echo "$text" | grep -qF "This Agent ID is frozen after a late loan and cannot join."; then ok "a frozen Agent ID is told why it cannot join"; else bad "no frozen message after pressing Join as the frozen holder"; fi
[ "$(rung_call 'distinctHandles()(uint256)')" = "$BEFORE" ] && ok "chain: the refused click added nothing" || bad "chain: count moved on a refused click"

[ "$fails" -eq 0 ] && echo "E2E WEB PASS" || { echo "E2E WEB FAIL ($fails)"; exit 1; }
