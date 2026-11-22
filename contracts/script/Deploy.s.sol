// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {Rung, IAgentID, IERC20} from "../src/Rung.sol";

interface IRegistrySigner {
    function signer() external view returns (address);
}

/// forge script script/Deploy.s.sol --rpc-url bsc --account <keystore> --broadcast --verify
/// Writes ../deployments/bsc.json and ../skill/rung/scripts/rung.json so the skill and web app pick up the address.
contract Deploy is Script {
    IAgentID constant AGENT_ID = IAgentID(0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F);
    IERC20 constant USDT = IERC20(0x55d398326f99059fF775485246999027B3197955);

    function run() external returns (Rung rung) {
        vm.startBroadcast();
        rung = new Rung(AGENT_ID, USDT);
        vm.stopBroadcast();
        console.log("Rung deployed at", address(rung));

        string memory obj = "deployment";
        vm.serializeUint(obj, "chainId", block.chainid);
        vm.serializeUint(obj, "deployBlock", block.number);
        vm.serializeAddress(obj, "agentId", address(AGENT_ID));
        vm.serializeAddress(obj, "usdt", address(USDT));
        vm.serializeAddress(obj, "signer", IRegistrySigner(address(AGENT_ID)).signer());
        vm.serializeString(obj, "rpc", "https://bsc-dataseed.bnbchain.org");
        string memory json = vm.serializeAddress(obj, "rung", address(rung));
        string memory name = block.chainid == 56 ? "bsc" : vm.toString(block.chainid);
        vm.writeJson(json, string.concat(vm.projectRoot(), "/../deployments/", name, ".json"));
        if (block.chainid == 56) vm.writeJson(json, string.concat(vm.projectRoot(), "/../skill/rung/scripts/rung.json"));
    }
}
