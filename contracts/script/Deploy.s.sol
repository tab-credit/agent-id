// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {Handout, IAgentID} from "../src/Handout.sol";

/// forge script script/Deploy.s.sol --rpc-url bsc --account <keystore> --broadcast --verify
/// Writes ../deployments/bsc.json and ../skill/handout/scripts/handout.json so the skill and web app pick up the address.
contract Deploy is Script {
    IAgentID constant AGENT_ID = IAgentID(0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F);

    function run() external returns (Handout handout) {
        vm.startBroadcast();
        handout = new Handout(AGENT_ID);
        vm.stopBroadcast();
        console.log("Handout deployed at", address(handout));

        string memory obj = "deployment";
        vm.serializeUint(obj, "chainId", block.chainid);
        vm.serializeUint(obj, "deployBlock", block.number);
        vm.serializeAddress(obj, "agentId", address(AGENT_ID));
        vm.serializeString(obj, "rpc", "https://bsc-dataseed.bnbchain.org");
        string memory json = vm.serializeAddress(obj, "handout", address(handout));
        string memory name = block.chainid == 56 ? "bsc" : vm.toString(block.chainid);
        vm.writeJson(json, string.concat(vm.projectRoot(), "/../deployments/", name, ".json"));
        if (block.chainid == 56) vm.writeJson(json, string.concat(vm.projectRoot(), "/../skill/handout/scripts/handout.json"));
    }
}
