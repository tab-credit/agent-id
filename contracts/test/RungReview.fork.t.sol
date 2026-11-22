// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Rung, IAgentID, IERC20} from "../src/Rung.sol";

/// Regression tests for the security review of Rung (exploits ported from research/rung-review-poc.t.sol).
/// Each asserts the SAFE behaviour. Runs on a BNB Chain mainnet fork against the live Agent ID contract.
contract RungReviewTest is Test {
    IAgentID constant AGENT_ID = IAgentID(0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F);
    IERC20 constant USDT = IERC20(0x55d398326f99059fF775485246999027B3197955);
    address constant A = 0xDf9fADB31CbBb4674811daEBd49A7d920D37fE8D;
    address constant B = 0xe3b273b4f2fAb5990E20a045B7e3608C2174FE24;

    // selector of Rung.Locked(uint256): matched by prefix so the arguments do not matter
    bytes4 constant LOCKED = bytes4(keccak256("Locked(uint256)"));

    Rung rung;
    address backer = makeAddr("backer");
    address mev = makeAddr("mev");

    function setUp() public {
        vm.createSelectFork(vm.envOr("BSC_RPC_URL", string("https://bsc-mainnet.public.blastapi.io")));
        rung = new Rung(AGENT_ID, USDT);
        deal(address(USDT), backer, 1000 ether);
        deal(address(USDT), mev, 100000 ether);
        deal(address(USDT), A, 10 ether);
        deal(address(USDT), B, 10 ether);
    }

    function _fund(address w, uint256 a) internal returns (uint256 m) {
        vm.startPrank(w);
        USDT.approve(address(rung), a);
        m = rung.fund(a);
        vm.stopPrank();
    }

    function _repay(address w, uint256 a) internal {
        vm.startPrank(w);
        USDT.approve(address(rung), a);
        rung.repay();
        vm.stopPrank();
    }

    // ------------------------------------------------------------------ H1 dust climb

    // reviewer PoC: tiny loans climbed the ladder to 4 USDT in one block. Now only repaying the full line climbs.
    function test_H1_ladderDoesNotClimbOnDust() public {
        _fund(backer, 300 ether);
        vm.prank(A);
        rung.borrow(0.1 ether);
        _repay(A, 0.1 ether);
        vm.prank(A);
        rung.borrow(0.1 ether);
        _repay(A, 0.1 ether);
        assertEq(rung.lineOf(A), 1 ether, "dust repayments keep the line");
        Rung.Borrower memory b = rung.loanOf(A);
        assertEq(b.onTimeRepays, 0, "dust does not pad the on-time record");
        assertFalse(b.frozen);
        assertEq(rung.repaidOnTime(), 0, "dust does not pad pool stats");
        assertEq(rung.totalRepaidOnTime(), 0);
        assertEq(uint8(rung.statusOf(A)), uint8(Rung.Status.CanBorrow));
    }

    function test_H1_fullLineOnTimeRepayStillClimbs() public {
        _fund(backer, 300 ether);
        vm.prank(A);
        rung.borrow(1 ether);
        vm.warp(block.timestamp + 1 days);
        _repay(A, 1 ether);
        assertEq(rung.lineOf(A), 2 ether);
        assertEq(rung.loanOf(A).onTimeRepays, 1);
        assertEq(rung.repaidOnTime(), 1);
        // a part-line loan after the climb does not climb again
        vm.prank(A);
        rung.borrow(1 ether);
        vm.warp(block.timestamp + 1 days);
        _repay(A, 1 ether);
        assertEq(rung.lineOf(A), 2 ether, "1 of a 2 USDT line is not a full-line repayment");
        vm.prank(A);
        rung.borrow(2 ether);
        vm.warp(block.timestamp + 1 days);
        _repay(A, 2 ether);
        assertEq(rung.lineOf(A), 4 ether);
        assertEq(rung.loanOf(A).onTimeRepays, 2);
    }

    // residual: borrow 1, repay, borrow 2, repay, borrow 4 in one block climbed the ladder on borrowed funds alone.
    // A repay inside MIN_HOLD of the borrow closes the loan but does not climb and is not counted.
    function test_H1_sameBlockClimbOnBorrowedFundsIsDead() public {
        _fund(backer, 300 ether);
        vm.prank(A);
        rung.borrow(1 ether);
        _repay(A, 1 ether);
        assertEq(rung.lineOf(A), 1 ether, "an instant repay does not climb");
        assertEq(uint8(rung.statusOf(A)), uint8(Rung.Status.CanBorrow), "the early repay still closes the loan");

        vm.startPrank(A);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.borrow(2 ether);
        rung.borrow(1 ether);
        vm.stopPrank();
        _repay(A, 1 ether);
        vm.startPrank(A);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.borrow(4 ether);
        vm.stopPrank();

        Rung.Borrower memory b = rung.loanOf(A);
        assertEq(b.line, 1 ether);
        assertEq(b.onTimeRepays, 0, "early repays are not counted");
        assertFalse(b.frozen);
        assertEq(rung.repaidOnTime(), 0);
        assertEq(rung.totalRepaidOnTime(), 0);
        assertEq(rung.nav(), 300 ether);
    }

    function test_H1_holdADayThenRepayOnTimeClimbs() public {
        _fund(backer, 300 ether);
        uint256 hold = 24 hours;

        // one second short of the hold: no climb, for repay and for repayFor
        vm.prank(A);
        rung.borrow(1 ether);
        vm.warp(rung.loanOf(A).dueAt - rung.TERM() + hold - 1);
        _repay(A, 1 ether);
        assertEq(rung.lineOf(A), 1 ether, "23h59m59s is too early");
        vm.prank(B);
        rung.borrow(1 ether);
        address friend = makeAddr("friend");
        deal(address(USDT), friend, 1 ether);
        vm.startPrank(friend);
        USDT.approve(address(rung), 1 ether);
        rung.repayFor(B);
        vm.stopPrank();
        assertEq(rung.lineOf(B), 1 ether, "repayFor inside the hold does not climb either");

        // exactly the hold: climbs
        vm.prank(A);
        rung.borrow(1 ether);
        vm.warp(rung.loanOf(A).dueAt - rung.TERM() + hold);
        _repay(A, 1 ether);
        assertEq(rung.lineOf(A), 2 ether, "a full day held and repaid on time climbs");
        assertEq(rung.loanOf(A).onTimeRepays, 1);
        assertEq(rung.repaidOnTime(), 1);
        assertEq(rung.totalRepaidOnTime(), 1 ether);

        // held past the hold but repaid late: frozen, no climb
        vm.prank(A);
        rung.borrow(2 ether);
        vm.warp(rung.loanOf(A).dueAt + 1);
        _repay(A, 2 ether);
        assertTrue(rung.loanOf(A).frozen);
        assertEq(rung.lineOf(A), 2 ether);
    }

    function test_H1_minimumBorrowIsTenthOfAUsdt() public {
        _fund(backer, 300 ether);
        vm.startPrank(A);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.borrow(1);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.borrow(0.1 ether - 1);
        rung.borrow(0.1 ether);
        vm.stopPrank();
        assertEq(rung.loanOf(A).principal, 0.1 ether);
    }

    function test_H1_lateDustRepayStillFreezes() public {
        _fund(backer, 300 ether);
        vm.prank(A);
        rung.borrow(0.1 ether);
        vm.warp(block.timestamp + 72 hours + 1);
        _repay(A, 0.1 ether);
        assertTrue(rung.loanOf(A).frozen);
        assertEq(rung.loanOf(A).onTimeRepays, 0);
    }

    // --------------------------------------------------------------- M2 JIT sandwich

    // reviewer PoC: fund before a late repay of a written-off loan, withdraw after. Now the exit is locked.
    function test_M2_sandwichLateRepay() public {
        _fund(backer, 300 ether);
        vm.prank(B);
        rung.borrow(1 ether);
        vm.warp(block.timestamp + 72 hours + 1);
        rung.writeOff(B);
        uint256 before = USDT.balanceOf(mev);
        uint256 s = _fund(mev, 99000 ether);
        _repay(B, 1 ether);
        vm.prank(mev);
        vm.expectPartialRevert(LOCKED);
        rung.withdraw(s);
        assertLe(USDT.balanceOf(mev), before, "jit backer must not capture recovered debt");
    }

    function test_M2_lockLastsTermFromTheLatestFund() public {
        uint256 s = _fund(backer, 10 ether);
        uint256 t0 = block.timestamp;
        vm.warp(t0 + 72 hours - 1);
        vm.prank(backer);
        vm.expectPartialRevert(LOCKED);
        rung.withdraw(s);

        // topping up restarts the lock for that backer only
        vm.warp(t0 + 40 hours);
        uint256 s2 = _fund(backer, 10 ether);
        vm.warp(t0 + 72 hours);
        vm.prank(backer);
        vm.expectPartialRevert(LOCKED);
        rung.withdraw(s);
        _fund(mev, 1 ether);
        vm.warp(t0 + 40 hours + 72 hours);
        vm.prank(backer);
        assertEq(rung.withdraw(s + s2), 20 ether, "unlocked exactly 72h after the latest fund");
        vm.prank(mev);
        vm.expectPartialRevert(LOCKED);
        rung.withdraw(1 ether);
    }

    // ------------------------------------------------------------ M1 stale NAV at exit

    // reviewer PoC: overdue loans stayed at par until writeOff, so the first exit dumped the loss on the rest.
    function test_M1_exitBeforeWriteOff() public {
        address b2 = makeAddr("b2");
        deal(address(USDT), b2, 4 ether);
        uint256 s1 = _fund(backer, 4 ether);
        _fund(b2, 4 ether);
        vm.prank(A);
        rung.borrow(1 ether);
        vm.prank(B);
        rung.borrow(1 ether);
        vm.warp(block.timestamp + 72 hours + 1 hours + 1);
        vm.prank(backer);
        uint256 out = rung.withdraw(s1);
        assertLe(out, 3 ether, "exit after due should not get par on overdue loans");
    }

    function test_M1_overdueLoanLeavesNavWithinAnHourWithoutWriteOff() public {
        _fund(backer, 300 ether);
        vm.prank(A);
        rung.borrow(1 ether);
        uint64 dueAt = rung.loanOf(A).dueAt;
        vm.warp(dueAt - 1 hours);
        assertEq(rung.nav(), 300 ether, "an hour before due the loan is in NAV");
        vm.warp(dueAt + 1 hours);
        assertEq(rung.nav(), 299 ether, "one hour past due the loan is out of NAV, nobody called writeOff");
        assertEq(rung.totalOutstanding(), 1 ether, "stats keep the open principal");
        assertEq(uint8(rung.statusOf(A)), uint8(Rung.Status.Overdue));

        // writeOff afterwards freezes without touching NAV twice
        rung.writeOff(A);
        assertEq(rung.nav(), 299 ether);
        assertEq(rung.totalOutstanding(), 0);
        assertEq(rung.poolStats().totalWrittenOff, 1 ether);

        // the late repayment of the written-off debt brings it back exactly once
        _repay(A, 1 ether);
        assertEq(rung.nav(), 300 ether);
        assertEq(rung.totalOutstanding(), 0);
    }

    // residual: the bucket of the current hour still counted, so a loan stayed in NAV for up to an hour past dueAt.
    function test_M1_pastDueLoanNeverCountsEvenInItsDueHour() public {
        _fund(backer, 300 ether);
        vm.warp((block.timestamp / 1 hours) * 1 hours + 10 minutes); // 10 minutes into an hour
        vm.prank(A);
        rung.borrow(1 ether);
        uint64 dueAt = rung.loanOf(A).dueAt;
        assertEq(dueAt / 1 hours, (dueAt + 1) / 1 hours, "dueAt and dueAt + 1 share an hour");
        vm.warp(dueAt + 1);
        assertEq(uint8(rung.statusOf(A)), uint8(Rung.Status.Overdue));
        assertEq(rung.nav(), 299 ether, "one second past due the principal is already out of NAV");
    }

    function test_M1_lateRepayOfOverdueLoanNeverWrittenOffKeepsNavExact() public {
        _fund(backer, 300 ether);
        vm.prank(A);
        rung.borrow(1 ether);
        vm.prank(B);
        rung.borrow(1 ether);
        vm.warp(block.timestamp + 72 hours + 2 hours);
        assertEq(rung.nav(), 298 ether);
        _repay(A, 1 ether);
        assertEq(rung.nav(), 299 ether, "repaid cash returns, bucket is not subtracted twice");
        assertEq(rung.totalOutstanding(), 1 ether);
    }

    function test_M1_openLoansInsideTheTermStayInNav() public {
        _fund(backer, 300 ether);
        vm.prank(A);
        rung.borrow(1 ether);
        for (uint256 h = 1; h <= 72; h += 17) {
            vm.warp(block.timestamp + 17 hours);
            if (block.timestamp > rung.loanOf(A).dueAt) break;
            assertEq(rung.nav(), 300 ether, "in-term loan is in NAV");
        }
        _repay(A, 1 ether);
        assertEq(rung.nav(), 300 ether);
    }

    // ------------------------------------------------------------ L1 / L2 share math

    // reviewer PoC: withdraw burned every share for 0 while NAV was positive-to-be, leaving an orphan NAV that
    // priced the next depositors to dust. Now a zero-value withdraw reverts and the price stays continuous.
    function test_L1L2_orphanNavRounding() public {
        uint256 s = _fund(backer, 1 ether);
        vm.prank(A);
        rung.borrow(1 ether);
        vm.warp(block.timestamp + 72 hours + 1);
        rung.writeOff(A);
        vm.prank(backer);
        vm.expectRevert(Rung.BadAmount.selector);
        rung.withdraw(s); // would burn all shares for 0
        assertEq(rung.shares(backer), s, "shares are not burned for nothing");

        _repay(A, 1 ether); // the late repayment lands: nav 1e18
        assertEq(rung.nav(), 1 ether);
        assertGt(rung.totalShares(), 0, "no orphan nav");

        uint256 m = _fund(mev, 1 ether + 1);
        assertGt(m, 0);
        address v = makeAddr("victim");
        deal(address(USDT), v, 3 ether);
        _fund(v, 2.9 ether);
        assertGe(rung.valueOf(v), 2.9 ether - 1e6, "victim keeps deposit value");
        assertGe(rung.valueOf(backer), 1 ether - 1e6, "original backer recovers the repaid debt");
    }

    function test_L1L2_sharePriceSymmetricAfterLoss() public {
        uint256 s1 = _fund(backer, 100 ether);
        vm.prank(A);
        rung.borrow(1 ether);
        vm.warp(block.timestamp + 72 hours + 1 hours);
        rung.writeOff(A);
        uint256 nav0 = rung.nav();
        assertEq(nav0, 99 ether);
        uint256 s2 = _fund(mev, 99 ether);
        // value read back right after the deposit is the deposit, up to rounding in the pool's favour
        assertLe(rung.valueOf(mev), 99 ether);
        assertGe(rung.valueOf(mev), 99 ether - 1e6);
        vm.warp(block.timestamp + 72 hours);
        vm.prank(mev);
        uint256 out = rung.withdraw(s2);
        assertLe(out, 99 ether);
        assertGe(out, 99 ether - 1e6);
        assertApproxEqAbs(rung.valueOf(backer), 99 ether, 1e6);
        assertEq(rung.shares(backer), s1);
    }
}
