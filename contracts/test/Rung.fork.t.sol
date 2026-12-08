// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Rung, IAgentID, IERC20} from "../src/Rung.sol";

/// Runs against the live SPACE ID Agent ID contract and the real BSC USDT on a BNB Chain mainnet fork.
/// Holders below were read from Registered events on 2026-11-21 (block ~134,837,300).
contract RungForkTest is Test {
    IAgentID constant AGENT_ID = IAgentID(0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F);
    IERC20 constant USDT = IERC20(0x55d398326f99059fF775485246999027B3197955);

    address constant HOLDER_A = 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D;
    address constant HOLDER_B = 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24;
    address constant HOLDER_C = 0x23eb54721e7434181dD69f312Dd1C74bb5Fe4A45;

    Rung rung;
    address backer = makeAddr("backer");
    address backer2 = makeAddr("backer2");
    address friend = makeAddr("friend-without-agent-id");
    address keeper = makeAddr("keeper");
    address farmer = makeAddr("farmer-without-agent-id");

    function setUp() public {
        vm.createSelectFork(vm.envOr("BSC_RPC_URL", string("https://bsc-mainnet.public.blastapi.io")));
        rung = new Rung(AGENT_ID, USDT);
        deal(address(USDT), backer, 1_000 ether);
        deal(address(USDT), backer2, 1_000 ether);
        deal(address(USDT), friend, 10 ether);
        deal(address(USDT), farmer, 10 ether);
    }

    function _fund(address who, uint256 amount) internal returns (uint256 minted) {
        vm.startPrank(who);
        USDT.approve(address(rung), amount);
        minted = rung.fund(amount);
        vm.stopPrank();
    }

    function _borrow(address who, uint256 amount) internal {
        vm.prank(who);
        rung.borrow(amount);
    }

    function _repay(address who, uint256 amount) internal {
        vm.startPrank(who);
        USDT.approve(address(rung), amount);
        rung.repay();
        vm.stopPrank();
    }

    function _status(address who) internal view returns (Rung.Status) {
        return rung.statusOf(who);
    }

    // ---------------------------------------------------------------- borrowing

    function test_realHoldersGetFirstLineAndOthersGetNone() public view {
        assertGt(AGENT_ID.balanceOf(HOLDER_A), 0);
        assertEq(rung.lineOf(HOLDER_A), rung.FIRST_LINE());
        assertEq(rung.lineOf(farmer), 0);
        assertEq(rung.FIRST_LINE(), 1 ether);
        assertEq(rung.MAX_LINE(), 4 ether);
        assertEq(rung.TERM(), 72 hours);
    }

    function test_holderBorrowsFirstLine() public {
        _fund(backer, 300 ether);
        assertEq(uint8(_status(HOLDER_A)), uint8(Rung.Status.CanBorrow));
        string memory handle = AGENT_ID.handleOf(HOLDER_A);

        uint256 before = USDT.balanceOf(HOLDER_A);
        vm.expectEmit(true, true, false, true);
        emit Rung.Borrowed(keccak256(bytes(handle)), HOLDER_A, handle, 1 ether, block.timestamp + 72 hours);
        _borrow(HOLDER_A, 1 ether);

        assertEq(USDT.balanceOf(HOLDER_A) - before, 1 ether);
        assertEq(uint8(_status(HOLDER_A)), uint8(Rung.Status.HasLoan));
        Rung.Borrower memory b = rung.loanOf(HOLDER_A);
        assertEq(b.principal, 1 ether);
        assertEq(b.dueAt, block.timestamp + 72 hours);
        assertEq(b.line, 1 ether);
        assertFalse(b.frozen);

        Rung.PoolStats memory p = rung.poolStats();
        assertEq(p.cash, 299 ether);
        assertEq(p.outstanding, 1 ether);
        assertEq(p.totalBorrowed, 1 ether);
        assertEq(p.borrowers, 1);
        assertEq(p.loans, 1);
        assertEq(rung.nav(), 300 ether);
    }

    function test_onTimeRepayDoublesLineToTheCap() public {
        _fund(backer, 300 ether);
        uint256 start = USDT.balanceOf(HOLDER_A);

        _borrow(HOLDER_A, 1 ether);
        vm.warp(block.timestamp + 1 days);
        _repay(HOLDER_A, 1 ether);
        assertEq(rung.lineOf(HOLDER_A), 2 ether);
        assertEq(uint8(_status(HOLDER_A)), uint8(Rung.Status.CanBorrow));

        vm.prank(HOLDER_A);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.borrow(3 ether);

        _borrow(HOLDER_A, 2 ether);
        vm.warp(block.timestamp + 1 days);
        _repay(HOLDER_A, 2 ether);
        assertEq(rung.lineOf(HOLDER_A), 4 ether);

        _borrow(HOLDER_A, 4 ether);
        vm.warp(block.timestamp + 1 days);
        _repay(HOLDER_A, 4 ether);
        assertEq(rung.lineOf(HOLDER_A), 4 ether, "capped at MAX_LINE");

        Rung.Borrower memory b = rung.loanOf(HOLDER_A);
        assertEq(b.onTimeRepays, 3);
        assertEq(b.principal, 0);
        assertFalse(b.frozen);
        assertEq(USDT.balanceOf(HOLDER_A), start, "interest free: holder ends where they began");

        Rung.PoolStats memory p = rung.poolStats();
        assertEq(p.cash, 300 ether);
        assertEq(p.outstanding, 0);
        assertEq(p.totalRepaidOnTime, 7 ether);
        assertEq(p.repaidOnTime, 3);
        assertEq(p.borrowers, 1);
        assertEq(rung.nav(), 300 ether);
    }

    function test_repayExactlyAtDueTimeIsOnTime() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_A, 1 ether);
        vm.warp(rung.loanOf(HOLDER_A).dueAt);
        _repay(HOLDER_A, 1 ether);
        assertEq(rung.lineOf(HOLDER_A), 2 ether);
        assertFalse(rung.loanOf(HOLDER_A).frozen);
    }

    function test_lateRepayClearsTheDebtButFreezesTheHandle() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_A, 1 ether);
        vm.warp(rung.loanOf(HOLDER_A).dueAt + 1);
        assertEq(uint8(_status(HOLDER_A)), uint8(Rung.Status.Overdue));

        _repay(HOLDER_A, 1 ether);

        Rung.Borrower memory b = rung.loanOf(HOLDER_A);
        assertTrue(b.frozen);
        assertEq(b.principal, 0);
        assertEq(b.onTimeRepays, 0);
        assertEq(b.line, 1 ether, "no doubling when late");
        assertEq(uint8(_status(HOLDER_A)), uint8(Rung.Status.Frozen));
        assertEq(rung.frozenCount(), 1);
        assertEq(rung.poolStats().cash, 300 ether);
        assertEq(rung.poolStats().outstanding, 0);
        assertEq(rung.nav(), 300 ether);
    }

    function test_frozenHandleCannotBorrow() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_A, 1 ether);
        vm.warp(block.timestamp + 72 hours + 1);
        _repay(HOLDER_A, 1 ether);

        vm.prank(HOLDER_A);
        vm.expectRevert(abi.encodeWithSelector(Rung.NotBorrowable.selector, Rung.Status.Frozen));
        rung.borrow(0.5 ether);
    }

    function test_secondLoanWhileOneIsOpenReverts() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_A, 0.5 ether);
        vm.prank(HOLDER_A);
        vm.expectRevert(abi.encodeWithSelector(Rung.NotBorrowable.selector, Rung.Status.HasLoan));
        rung.borrow(0.5 ether);

        vm.warp(block.timestamp + 72 hours + 1);
        vm.prank(HOLDER_A);
        vm.expectRevert(abi.encodeWithSelector(Rung.NotBorrowable.selector, Rung.Status.Overdue));
        rung.borrow(0.5 ether);
    }

    function test_walletWithoutAgentIdIsRefused() public {
        _fund(backer, 300 ether);
        assertEq(uint8(_status(farmer)), uint8(Rung.Status.NoAgentId));
        vm.prank(farmer);
        vm.expectRevert(abi.encodeWithSelector(Rung.NotBorrowable.selector, Rung.Status.NoAgentId));
        rung.borrow(1 ether);
        assertEq(rung.poolStats().borrowers, 0);

        vm.prank(farmer);
        vm.expectRevert(Rung.NoLoan.selector);
        rung.repay();
    }

    function test_emptyPoolRefusesBorrowing() public {
        assertEq(uint8(_status(HOLDER_A)), uint8(Rung.Status.PoolEmpty));
        vm.prank(HOLDER_A);
        vm.expectRevert(abi.encodeWithSelector(Rung.NotBorrowable.selector, Rung.Status.PoolEmpty));
        rung.borrow(1 ether);

        _fund(backer, 0.5 ether);
        vm.prank(HOLDER_A);
        vm.expectRevert(abi.encodeWithSelector(Rung.PoolShort.selector, 0.5 ether));
        rung.borrow(1 ether);
        _borrow(HOLDER_A, 0.5 ether);
        assertEq(rung.poolStats().cash, 0);
        assertEq(uint8(_status(HOLDER_B)), uint8(Rung.Status.PoolEmpty));
    }

    function test_borrowAmountBounds() public {
        _fund(backer, 300 ether);
        vm.startPrank(HOLDER_A);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.borrow(0);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.borrow(1 ether + 1);
        vm.stopPrank();
    }

    // ----------------------------------------------------------------- write-off

    function test_writeOffAfterDueFreezesAndKeepsNavHonest() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_B, 1 ether);
        assertEq(rung.nav(), 300 ether);

        vm.prank(keeper);
        vm.expectRevert(Rung.NotOverdue.selector);
        rung.writeOff(HOLDER_B);

        vm.warp(block.timestamp + 72 hours + 1);
        vm.prank(keeper);
        rung.writeOff(HOLDER_B);

        assertEq(uint8(_status(HOLDER_B)), uint8(Rung.Status.Frozen));
        assertEq(rung.frozenCount(), 1);
        Rung.PoolStats memory p = rung.poolStats();
        assertEq(p.outstanding, 0);
        assertEq(p.totalWrittenOff, 1 ether);
        assertEq(rung.nav(), 299 ether, "the unpaid dollar is out of NAV");

        vm.prank(keeper);
        vm.expectRevert(Rung.NoLoan.selector);
        rung.writeOff(HOLDER_B);
        vm.prank(keeper);
        vm.expectRevert(Rung.NoLoan.selector);
        rung.writeOff(farmer);

        vm.prank(HOLDER_B);
        vm.expectRevert(abi.encodeWithSelector(Rung.NotBorrowable.selector, Rung.Status.Frozen));
        rung.borrow(1 ether);
    }

    function test_writtenOffDebtRepaidLaterReturnsToThePool() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_B, 1 ether);
        vm.warp(block.timestamp + 72 hours + 1);
        rung.writeOff(HOLDER_B);
        assertEq(rung.nav(), 299 ether);

        _repay(HOLDER_B, 1 ether);
        assertEq(rung.nav(), 300 ether);
        assertEq(rung.totalOutstanding(), 0, "no double decrement");
        assertEq(rung.poolStats().cash, 300 ether);
        assertEq(uint8(_status(HOLDER_B)), uint8(Rung.Status.Frozen));
        assertEq(rung.frozenCount(), 1);
    }

    // ------------------------------------------------------------------- repayFor

    function test_aFriendCanRepayOnTimeAndTheLineDoubles() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_B, 1 ether);
        uint256 bBefore = USDT.balanceOf(HOLDER_B);
        uint256 fBefore = USDT.balanceOf(friend);
        vm.warp(block.timestamp + 1 days);

        vm.startPrank(friend);
        USDT.approve(address(rung), 1 ether);
        rung.repayFor(HOLDER_B);
        vm.stopPrank();

        assertEq(fBefore - USDT.balanceOf(friend), 1 ether);
        assertEq(USDT.balanceOf(HOLDER_B), bBefore, "borrower pays nothing");
        assertEq(rung.lineOf(HOLDER_B), 2 ether);
        assertEq(rung.loanOf(HOLDER_B).principal, 0);

        vm.prank(friend);
        vm.expectRevert(Rung.NoLoan.selector);
        rung.repayFor(HOLDER_B);
    }

    function test_aFriendRepayingLateDoesNotUnfreeze() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_C, 1 ether);
        vm.warp(block.timestamp + 72 hours + 1);

        vm.startPrank(friend);
        USDT.approve(address(rung), 1 ether);
        rung.repayFor(HOLDER_C);
        vm.stopPrank();

        assertEq(rung.poolStats().cash, 300 ether);
        assertTrue(rung.loanOf(HOLDER_C).frozen);
        vm.prank(HOLDER_C);
        vm.expectRevert(abi.encodeWithSelector(Rung.NotBorrowable.selector, Rung.Status.Frozen));
        rung.borrow(1 ether);
    }

    // -------------------------------------------------------------------- backers

    function test_backersShareDefaultsAtNav() public {
        uint256 s1 = _fund(backer, 100 ether);
        uint256 s2 = _fund(backer2, 100 ether);
        assertEq(s1, 100 ether, "first deposit is 1:1");
        assertEq(s2, 100 ether);

        _borrow(HOLDER_A, 1 ether);
        _borrow(HOLDER_B, 1 ether);
        vm.warp(block.timestamp + 72 hours + 1);
        rung.writeOff(HOLDER_A);
        rung.writeOff(HOLDER_B);
        assertEq(rung.nav(), 198 ether);
        assertEq(rung.valueOf(backer), 99 ether);

        uint256 before = USDT.balanceOf(backer);
        vm.prank(backer);
        uint256 out = rung.withdraw(s1);
        assertEq(out, 99 ether);
        assertEq(USDT.balanceOf(backer) - before, 99 ether);
        assertEq(rung.valueOf(backer2), 99 ether);
        assertEq(rung.nav(), 99 ether);

        // a later backer buys in at the reduced NAV and cannot dilute or be diluted
        deal(address(USDT), farmer, 99 ether);
        uint256 s3 = _fund(farmer, 99 ether);
        assertApproxEqAbs(s3, 100 ether, 1);
        assertApproxEqAbs(rung.valueOf(farmer), 99 ether, 1);
    }

    function test_withdrawRevertsWhileCashIsOut() public {
        uint256 s = _fund(backer, 3 ether);
        vm.warp(block.timestamp + 12 hours);
        _borrow(HOLDER_A, 1 ether);
        _borrow(HOLDER_B, 1 ether);
        _borrow(HOLDER_C, 1 ether);
        assertEq(rung.poolStats().cash, 0);
        vm.warp(block.timestamp + 60 hours); // the backer's lock ends; the loans are still inside their term

        vm.prank(backer);
        vm.expectRevert(abi.encodeWithSelector(Rung.Illiquid.selector, 3 ether, 0));
        rung.withdraw(s);

        _repay(HOLDER_A, 1 ether);
        vm.prank(backer);
        assertEq(rung.withdraw(1 ether), 1 ether);
        assertEq(rung.shares(backer), 2 ether);

        vm.prank(backer);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.withdraw(3 ether);
    }

    function test_inflationAttackFails() public {
        // attacker takes the first share for 1 wei, then donates USDT straight to the contract
        _fund(backer, 1);
        vm.prank(backer);
        USDT.transfer(address(rung), 500 ether);
        assertEq(rung.nav(), 1, "donation is outside the pool");

        uint256 minted = _fund(backer2, 100 ether);
        assertEq(minted, 100 ether, "victim is not rounded to zero shares");
        assertEq(rung.valueOf(backer2), 100 ether);

        uint256 before = USDT.balanceOf(backer2);
        vm.warp(block.timestamp + 72 hours);
        vm.prank(backer2);
        rung.withdraw(minted);
        assertEq(USDT.balanceOf(backer2) - before, 100 ether);
        assertEq(rung.valueOf(backer), 1, "attacker keeps only their wei");
    }

    function test_backersNeedNoAgentId() public {
        assertEq(AGENT_ID.balanceOf(backer), 0);
        assertEq(_fund(backer, 10 ether), 10 ether);
    }

    function test_rejectsFeeOnTransferToken() public {
        FeeToken fot = new FeeToken();
        Rung r = new Rung(AGENT_ID, IERC20(address(fot)));
        fot.mint(backer, 100 ether);
        vm.startPrank(backer);
        fot.approve(address(r), 10 ether);
        vm.expectRevert(Rung.FeeOnTransfer.selector);
        r.fund(10 ether);
        vm.stopPrank();
    }

    // ----------------------------------------------------------------------- join

    function test_joinRecordsTheHandleForGasOnly() public {
        _fund(backer, 300 ether);
        string memory handle = AGENT_ID.handleOf(HOLDER_A);
        uint256 usdtBefore = USDT.balanceOf(HOLDER_A);
        assertFalse(rung.joinedOf(HOLDER_A));
        assertEq(rung.distinctHandles(), 0);

        vm.expectEmit(true, true, false, true);
        emit Rung.Joined(keccak256(bytes(handle)), HOLDER_A, handle);
        vm.prank(HOLDER_A);
        rung.join();

        assertTrue(rung.joinedOf(HOLDER_A));
        assertEq(rung.distinctHandles(), 1);
        // no credit rule moved: same line, same status, same record, same money, nobody counted as a borrower
        assertEq(rung.lineOf(HOLDER_A), 1 ether);
        assertEq(uint8(_status(HOLDER_A)), uint8(Rung.Status.CanBorrow));
        Rung.Borrower memory b = rung.loanOf(HOLDER_A);
        assertEq(b.principal, 0);
        assertEq(b.dueAt, 0);
        assertEq(b.onTimeRepays, 0);
        assertFalse(b.frozen);
        assertEq(USDT.balanceOf(HOLDER_A), usdtBefore);
        assertEq(rung.poolStats().borrowers, 0);
        assertEq(rung.poolStats().loans, 0);
        assertEq(rung.nav(), 300 ether);

        Rung.Activity[] memory feed = rung.recentEvents(1);
        assertEq(feed[0].who, HOLDER_A);
        assertEq(uint8(feed[0].kind), uint8(Rung.Kind.Joined));
        assertEq(feed[0].amount, 0);
    }

    function test_joinNeedsNoPoolCash() public {
        vm.prank(HOLDER_A);
        rung.join();
        assertEq(rung.distinctHandles(), 1);
    }

    function test_joinTwiceReverts() public {
        vm.startPrank(HOLDER_A);
        rung.join();
        vm.expectRevert(Rung.AlreadyJoined.selector);
        rung.join();
        vm.stopPrank();
        assertEq(rung.distinctHandles(), 1);
        assertEq(rung.eventCount(), 1);
    }

    function test_joinWithoutAgentIdReverts() public {
        vm.prank(farmer);
        vm.expectRevert(Rung.NoAgentId.selector);
        rung.join();
        assertEq(rung.distinctHandles(), 0);
    }

    function test_frozenHandleCannotJoin() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_B, 1 ether);
        vm.warp(block.timestamp + 72 hours + 1);
        rung.writeOff(HOLDER_B);

        vm.prank(HOLDER_B);
        vm.expectRevert(Rung.HandleFrozen.selector);
        rung.join();
        assertFalse(rung.joinedOf(HOLDER_B));
        assertEq(rung.distinctHandles(), 1, "counted by its borrow, once");
    }

    function test_joinThenBorrowCountsTheHandleOnce() public {
        _fund(backer, 300 ether);
        vm.prank(HOLDER_A);
        rung.join();
        _borrow(HOLDER_A, 1 ether);
        assertEq(rung.distinctHandles(), 1);
        assertEq(rung.poolStats().borrowers, 1);
    }

    function test_borrowThenJoinCountsTheHandleOnce() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_A, 1 ether);
        assertEq(rung.distinctHandles(), 1, "a first borrow counts without a join");
        assertFalse(rung.joinedOf(HOLDER_A));
        vm.prank(HOLDER_A);
        rung.join();
        assertTrue(rung.joinedOf(HOLDER_A));
        assertEq(rung.distinctHandles(), 1);
        // the open loan is untouched, and later loans do not count the handle again
        assertEq(rung.loanOf(HOLDER_A).principal, 1 ether);
        vm.warp(block.timestamp + 1 days);
        _repay(HOLDER_A, 1 ether);
        _borrow(HOLDER_A, 2 ether);
        assertEq(rung.distinctHandles(), 1);
    }

    function test_distinctHandlesCountsEachHandle() public {
        _fund(backer, 300 ether);
        vm.prank(HOLDER_A);
        rung.join();
        _borrow(HOLDER_B, 1 ether);
        vm.prank(HOLDER_C);
        rung.join();
        assertEq(rung.distinctHandles(), 3);
        assertEq(rung.poolStats().borrowers, 1);
    }

    // ----------------------------------------------------------------------- feed

    function test_feedListsLatestFirst() public {
        _fund(backer, 300 ether);
        _borrow(HOLDER_A, 1 ether);
        _repay(HOLDER_A, 1 ether);
        _borrow(HOLDER_B, 1 ether);
        vm.warp(block.timestamp + 72 hours + 1);
        rung.writeOff(HOLDER_B);

        Rung.Activity[] memory feed = rung.recentEvents(10);
        assertEq(rung.eventCount(), 4);
        assertEq(feed.length, 4);
        assertEq(feed[0].who, HOLDER_B);
        assertEq(uint8(feed[0].kind), uint8(Rung.Kind.WrittenOff));
        assertEq(uint8(feed[1].kind), uint8(Rung.Kind.Borrowed));
        assertEq(uint8(feed[2].kind), uint8(Rung.Kind.RepaidOnTime));
        assertEq(feed[3].who, HOLDER_A);
        assertEq(rung.recentEvents(2).length, 2);
    }
}

/// Minimal 1%-fee token used only to prove fund() refuses fee-on-transfer assets.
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
