// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Handout, IAgentID, IERC20} from "../src/Handout.sol";

/// Runs against the live SPACE ID Agent ID contract on a BNB Chain mainnet fork.
/// Holders below were read from Registered events on 2026-11-21 (block ~134,837,300).
contract HandoutForkTest is Test {
    IAgentID constant AGENT_ID = IAgentID(0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F);
    IERC20 constant USDT = IERC20(0x55d398326f99059fF775485246999027B3197955);

    address constant HOLDER_A = 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D;
    address constant HOLDER_B = 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24;
    address constant HOLDER_C = 0x23eb54721e7434181dD69f312Dd1C74bb5Fe4A45;

    Handout handout;
    address creator = makeAddr("creator");
    address farmer = makeAddr("farmer-without-agent-id");

    function setUp() public {
        vm.createSelectFork(vm.envOr("BSC_RPC_URL", string("https://bsc-mainnet.public.blastapi.io")));
        handout = new Handout(AGENT_ID);
        vm.deal(creator, 10 ether);
        deal(address(USDT), creator, 1_000 ether);
    }

    function _nativeDrop(uint32 n) internal returns (uint256) {
        string[] memory none;
        vm.prank(creator);
        return handout.createDrop{value: 0.01 ether * n}(address(0), 0.01 ether, n, uint64(block.timestamp + 7 days), "launch drop", none);
    }

    function test_realHoldersAreRecognised() public view {
        assertGt(AGENT_ID.balanceOf(HOLDER_A), 0);
        assertGt(bytes(AGENT_ID.handleOf(HOLDER_A)).length, 0);
        assertEq(AGENT_ID.balanceOf(farmer), 0);
        assertEq(bytes(AGENT_ID.handleOf(farmer)).length, 0);
    }

    function test_holderClaimsNativeOncePerHandle() public {
        uint256 id = _nativeDrop(3);
        uint256 before = HOLDER_A.balance;
        assertEq(uint8(handout.statusOf(id, HOLDER_A)), uint8(Handout.Status.Claimable));

        vm.prank(HOLDER_A);
        handout.claim(id);

        assertEq(HOLDER_A.balance - before, 0.01 ether);
        assertTrue(handout.claimedBy(id, keccak256(bytes(AGENT_ID.handleOf(HOLDER_A)))));
        assertEq(handout.uniqueHumans(), 1);
        assertEq(handout.getDrop(id).claimed, 1);
        assertEq(uint8(handout.statusOf(id, HOLDER_A)), uint8(Handout.Status.AlreadyClaimed));

        vm.prank(HOLDER_A);
        vm.expectRevert(abi.encodeWithSelector(Handout.NotClaimable.selector, Handout.Status.AlreadyClaimed));
        handout.claim(id);
    }

    function test_walletWithoutAgentIdIsRefused() public {
        uint256 id = _nativeDrop(3);
        assertEq(uint8(handout.statusOf(id, farmer)), uint8(Handout.Status.NoAgentId));
        vm.prank(farmer);
        vm.expectRevert(abi.encodeWithSelector(Handout.NotClaimable.selector, Handout.Status.NoAgentId));
        handout.claim(id);
    }

    function test_usdtDropPaysHolders() public {
        string[] memory none;
        vm.startPrank(creator);
        (bool ok,) = address(USDT).call(abi.encodeWithSignature("approve(address,uint256)", address(handout), 50 ether));
        assertTrue(ok);
        uint256 id = handout.createDrop(address(USDT), 1 ether, 50, uint64(block.timestamp + 7 days), "50 x 1 USDT", none);
        vm.stopPrank();
        assertEq(USDT.balanceOf(address(handout)), 50 ether);

        uint256 before = USDT.balanceOf(HOLDER_B);
        vm.prank(HOLDER_B);
        handout.claim(id);
        assertEq(USDT.balanceOf(HOLDER_B) - before, 1 ether);
        assertEq(USDT.balanceOf(address(handout)), 49 ether);
    }

    function test_handleListedDropOnlyPaysNamedHandles() public {
        string[] memory handles = new string[](1);
        handles[0] = AGENT_ID.handleOf(HOLDER_B);
        vm.prank(creator);
        uint256 id = handout.createDrop{value: 0.05 ether}(address(0), 0.05 ether, 1, uint64(block.timestamp + 1 days), "thanks", handles);

        vm.prank(HOLDER_A);
        vm.expectRevert(abi.encodeWithSelector(Handout.NotClaimable.selector, Handout.Status.NotListed));
        handout.claim(id);

        uint256 before = HOLDER_B.balance;
        vm.prank(HOLDER_B);
        handout.claim(id);
        assertEq(HOLDER_B.balance - before, 0.05 ether);
    }

    function test_capIsEnforced() public {
        uint256 id = _nativeDrop(1);
        vm.prank(HOLDER_A);
        handout.claim(id);
        vm.prank(HOLDER_B);
        vm.expectRevert(abi.encodeWithSelector(Handout.NotClaimable.selector, Handout.Status.Exhausted));
        handout.claim(id);
    }

    function test_creatorReclaimsRemainderAfterDeadlineOnly() public {
        uint256 id = _nativeDrop(3);
        vm.prank(HOLDER_A);
        handout.claim(id);

        vm.prank(creator);
        vm.expectRevert(Handout.NotYet.selector);
        handout.reclaim(id);

        vm.warp(block.timestamp + 8 days);
        vm.prank(HOLDER_C);
        vm.expectRevert(abi.encodeWithSelector(Handout.NotClaimable.selector, Handout.Status.Expired));
        handout.claim(id);

        vm.prank(HOLDER_C);
        vm.expectRevert(Handout.NotCreator.selector);
        handout.reclaim(id);

        uint256 before = creator.balance;
        vm.prank(creator);
        handout.reclaim(id);
        assertEq(creator.balance - before, 0.02 ether);
        assertEq(address(handout).balance, 0);

        vm.prank(creator);
        vm.expectRevert(abi.encodeWithSelector(Handout.NotClaimable.selector, Handout.Status.Reclaimed));
        handout.reclaim(id);
    }

    function test_dropsAreIsolated() public {
        uint256 a = _nativeDrop(2);
        uint256 b = _nativeDrop(2);
        vm.prank(HOLDER_A);
        handout.claim(a);
        vm.prank(HOLDER_A);
        handout.claim(b);
        assertEq(handout.uniqueHumans(), 1);
        assertEq(handout.claimCount(), 2);
        Handout.ClaimRecord[] memory feed = handout.recentClaims(10);
        assertEq(feed.length, 2);
        assertEq(feed[0].dropId, b);
        assertEq(feed[0].claimer, HOLDER_A);
    }

    function test_rejectsBadParams() public {
        string[] memory none;
        uint64 dl = uint64(block.timestamp + 1 days);
        vm.startPrank(creator);
        vm.expectRevert(Handout.BadParams.selector);
        handout.createDrop{value: 0}(address(0), 0, 1, dl, "", none);
        vm.expectRevert(Handout.BadParams.selector);
        handout.createDrop{value: 1}(address(0), 1, 1, uint64(block.timestamp), "", none);
        vm.expectRevert(Handout.BadParams.selector);
        handout.createDrop{value: 1}(address(0), 1, 1, uint64(block.timestamp + 366 days), "", none);
        vm.expectRevert(Handout.WrongValue.selector);
        handout.createDrop{value: 1}(address(0), 1, 2, dl, "", none);

        string[] memory dup = new string[](2);
        dup[0] = AGENT_ID.handleOf(HOLDER_A);
        dup[1] = AGENT_ID.handleOf(HOLDER_A);
        vm.expectRevert(Handout.DuplicateHandle.selector);
        handout.createDrop{value: 2}(address(0), 1, 2, dl, "", dup);

        string[] memory one = new string[](1);
        one[0] = AGENT_ID.handleOf(HOLDER_A);
        vm.expectRevert(Handout.BadParams.selector);
        handout.createDrop{value: 2}(address(0), 1, 2, dl, "", one);
        vm.stopPrank();
    }

    function test_rejectsUnregisteredOrMistypedHandles() public {
        uint64 dl = uint64(block.timestamp + 1 days);
        string[] memory typo = new string[](1);
        typo[0] = string.concat(AGENT_ID.handleOf(HOLDER_A), ".ai");
        vm.prank(creator);
        vm.expectRevert(abi.encodeWithSelector(Handout.UnknownHandle.selector, typo[0]));
        handout.createDrop{value: 1}(address(0), 1, 1, dl, "", typo);

        string[] memory ghost = new string[](1);
        ghost[0] = "zz9handoutunclaimed";
        vm.prank(creator);
        vm.expectRevert(abi.encodeWithSelector(Handout.UnknownHandle.selector, ghost[0]));
        handout.createDrop{value: 1}(address(0), 1, 1, dl, "", ghost);
    }

    function test_rejectsFeeOnTransferToken() public {
        FeeToken fot = new FeeToken();
        fot.mint(creator, 100 ether);
        string[] memory none;
        vm.startPrank(creator);
        fot.approve(address(handout), 10 ether);
        vm.expectRevert(Handout.FeeOnTransfer.selector);
        handout.createDrop(address(fot), 1 ether, 10, uint64(block.timestamp + 1 days), "", none);
        vm.stopPrank();
    }
}

/// Minimal 1%-fee token used only to prove createDrop refuses fee-on-transfer assets.
contract FeeToken {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        return transferFrom(msg.sender, to, amount);
    }

    function transferFrom(address from, address to, uint256 amount) public returns (bool) {
        if (from != msg.sender) allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount - amount / 100;
        return true;
    }
}
