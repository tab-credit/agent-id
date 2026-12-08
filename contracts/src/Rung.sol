// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Read surface of the SPACE ID Agent ID contract on BNB Chain
/// (0x60b9262456de011f7d15a54cdd8c48baaa8b022f). One soulbound name.ai per Binance user.
interface IAgentID {
    function balanceOf(address owner) external view returns (uint256);
    function handleOf(address owner) external view returns (string memory);
}

interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function approve(address spender, uint256 amount) external returns (bool);
}

/// @title Rung
/// @notice Borrow 1 USDT on your name.ai. Repay it, your line doubles.
/// Every Agent ID holder starts with a 1 USDT line. Hold your full line at least a day, repay it inside the
/// 72 hour term and the line doubles (1, 2, 4 USDT); a smaller loan, or a repayment inside the first day, keeps
/// the line where it is, so tiny or same-block loans cannot farm the ladder (the minimum loan is 0.1 USDT). A late repayment freezes the handle for good. The record is keyed on the holder's
/// Agent ID handle, which is non-transferable: one line per handle, and a frozen handle cannot move to
/// another wallet. The registry's owner and signer keys decide who receives a handle; Rung trusts them.
/// Backers fund the pool and hold shares of it. A backer's shares unlock 72 hours after their latest deposit.
/// Backers fund loans; defaults reduce the pool; nothing in this contract promises a return.
/// join() is a free first step for a holder: it puts the handle on the record and grants nothing, moves nothing.
/// @dev No owner, no admin, no pause, no fee, no upgrade. Nobody can move pool funds except through
/// borrow, repay, withdraw and fund. Pool accounting is internal (`cash` plus `totalOutstanding`), so
/// USDT sent straight to the contract is not part of the pool and cannot be used to inflate the share
/// price. Fee-on-transfer tokens revert.
contract Rung {
    IAgentID public immutable agentId;
    IERC20 public immutable usdt;

    uint128 public constant FIRST_LINE = 1e18;
    uint128 public constant MAX_LINE = 4e18;
    uint128 public constant MIN_BORROW = 1e17;
    uint64 public constant TERM = 72 hours;
    /// A repayment earlier than this after the borrow closes the loan but never climbs the ladder, so a line
    /// cannot be climbed in one block on borrowed funds alone.
    uint64 public constant MIN_HOLD = 24 hours;

    /// One record per handle: keccak256(handleOf(address)).
    struct Borrower {
        uint128 line;
        uint128 principal;
        uint64 dueAt;
        uint32 onTimeRepays;
        bool frozen;
        bool writtenOff;
    }

    enum Status {
        CanBorrow,
        HasLoan,
        Overdue,
        Frozen,
        NoAgentId,
        PoolEmpty
    }

    enum Kind {
        Borrowed,
        RepaidOnTime,
        RepaidLate,
        WrittenOff,
        Joined
    }

    struct Activity {
        address who;
        Kind kind;
        uint128 amount;
        uint64 time;
    }

    struct PoolStats {
        uint256 cash;
        uint256 outstanding;
        uint256 totalBorrowed;
        uint256 totalRepaidOnTime;
        uint256 totalWrittenOff;
        uint256 loans;
        uint256 repaidOnTime;
        uint256 borrowers;
        uint256 frozenCount;
        uint256 totalShares;
    }

    mapping(bytes32 => Borrower) private _borrowers;
    Activity[] private _feed;

    uint256 public cash;
    uint256 public totalOutstanding;
    uint256 public totalBorrowed;
    uint256 public totalRepaidOnTime;
    uint256 public totalWrittenOff;
    uint256 public loans;
    uint256 public repaidOnTime;
    uint256 public borrowers;
    uint256 public frozenCount;
    /// Handles that have joined or borrowed, each counted once, whichever came first.
    uint256 public distinctHandles;
    mapping(bytes32 => bool) private _joined;

    uint256 public totalShares;
    mapping(address => uint256) public shares;
    /// Principal still open, bucketed by the hour its loan falls due (dueAt / 1 hours). Past-due buckets stop
    /// counting toward nav() on their own.
    mapping(uint256 => uint256) private _dueBucket;
    /// A backer cannot withdraw before this time: TERM after their latest fund().
    mapping(address => uint64) public lockedUntil;
    uint256 private _lock = 1;

    event Joined(bytes32 indexed handleHash, address indexed member, string handle);
    event Borrowed(bytes32 indexed handleHash, address indexed borrower, string handle, uint256 amount, uint256 dueAt);
    event Repaid(
        bytes32 indexed handleHash,
        address indexed borrower,
        address payer,
        string handle,
        uint256 amount,
        bool onTime,
        uint256 newLine
    );
    event WrittenOff(bytes32 indexed handleHash, address indexed borrower, string handle, uint256 amount);
    event Funded(address indexed backer, uint256 amount, uint256 shares);
    event Withdrawn(address indexed backer, uint256 shares, uint256 amount);

    error NotBorrowable(Status status);
    error BadAmount();
    error PoolShort(uint256 cash);
    error NoLoan();
    error NoAgentId();
    error HandleFrozen();
    error AlreadyJoined();
    error Locked(uint256 until);
    error NotOverdue();
    error Illiquid(uint256 needed, uint256 cash);
    error TransferFailed();
    error FeeOnTransfer();
    error Reentrant();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrant();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(IAgentID agentId_, IERC20 usdt_) {
        agentId = agentId_;
        usdt = usdt_;
    }

    // ---------------------------------------------------------------- borrowers

    /// @notice Put your Agent ID handle on Rung. Costs gas only, moves no funds and changes no line, status or
    /// debt. Once per handle. A frozen handle cannot join.
    function join() external nonReentrant {
        if (agentId.balanceOf(msg.sender) == 0) revert NoAgentId();
        string memory handle = agentId.handleOf(msg.sender);
        bytes32 h = keccak256(bytes(handle));
        Borrower storage b = _borrowers[h];
        if (b.frozen) revert HandleFrozen();
        if (_joined[h]) revert AlreadyJoined();

        _joined[h] = true;
        // a handle that already borrowed was counted by its first borrow
        if (b.line == 0) distinctHandles += 1;
        _log(msg.sender, Kind.Joined, 0);
        emit Joined(h, msg.sender, handle);
    }

    /// @notice Borrow up to your line, interest free, due in 72 hours. The caller must hold an Agent ID,
    /// not be frozen and have no open loan. USDT goes to the caller.
    function borrow(uint256 amount) external nonReentrant {
        Status s = statusOf(msg.sender);
        if (s != Status.CanBorrow) revert NotBorrowable(s);

        string memory handle = agentId.handleOf(msg.sender);
        bytes32 h = keccak256(bytes(handle));
        Borrower storage b = _borrowers[h];
        if (b.line == 0) {
            b.line = FIRST_LINE;
            borrowers += 1;
            if (!_joined[h]) distinctHandles += 1;
        }
        if (amount < MIN_BORROW || amount > b.line) revert BadAmount();
        if (amount > cash) revert PoolShort(cash);

        // amount <= line <= MAX_LINE, so it fits in uint128
        // forge-lint: disable-next-line(unsafe-typecast)
        uint128 principal = uint128(amount);
        b.principal = principal;
        b.dueAt = _now() + TERM;
        cash -= amount;
        totalOutstanding += amount;
        _dueBucket[b.dueAt / 1 hours] += amount;
        totalBorrowed += amount;
        loans += 1;
        _log(msg.sender, Kind.Borrowed, principal);

        _send(msg.sender, amount);
        emit Borrowed(h, msg.sender, handle, amount, b.dueAt);
    }

    /// @notice Repay your open loan in full. Approve exactly the principal to this contract first.
    /// Held at least 24 hours, on time and equal to your full line: your line doubles, up to 4 USDT. Repaid earlier the loan just closes. Late: the debt is cleared and the handle is frozen for good.
    function repay() external nonReentrant {
        _repay(msg.sender);
    }

    /// @notice Anyone can repay a borrower's open loan, for example a friend covering it. The borrower's
    /// record updates exactly as if they had paid; a late repayment still leaves the handle frozen.
    function repayFor(address borrower) external nonReentrant {
        _repay(borrower);
    }

    /// @notice After the due time, anyone can remove an unpaid loan from the pool's books and freeze the
    /// handle. The debt stays open: if the borrower (or anyone) repays later, the USDT returns to the pool.
    function writeOff(address borrower) external nonReentrant {
        string memory handle = agentId.handleOf(borrower);
        bytes32 h = keccak256(bytes(handle));
        Borrower storage b = _borrowers[h];
        if (b.principal == 0 || b.writtenOff) revert NoLoan();
        if (block.timestamp <= b.dueAt) revert NotOverdue();

        uint128 p = b.principal;
        b.writtenOff = true;
        totalOutstanding -= p;
        _dueBucket[b.dueAt / 1 hours] -= p;
        totalWrittenOff += p;
        if (!b.frozen) {
            b.frozen = true;
            frozenCount += 1;
        }
        _log(borrower, Kind.WrittenOff, p);
        emit WrittenOff(h, borrower, handle, p);
    }

    function _repay(address borrower) private {
        string memory handle = agentId.handleOf(borrower);
        bytes32 h = keccak256(bytes(handle));
        Borrower storage b = _borrowers[h];
        uint128 p = b.principal;
        if (p == 0) revert NoLoan();

        bool onTime = block.timestamp <= b.dueAt;
        b.principal = 0;
        cash += p;
        if (b.writtenOff) b.writtenOff = false;
        else {
            totalOutstanding -= p;
            _dueBucket[b.dueAt / 1 hours] -= p;
        }

        if (onTime) {
            // only a full line held at least MIN_HOLD (borrowedAt = dueAt - TERM) climbs and counts, so dust and
            // same-block loans cannot farm the ladder or the stats
            if (p == b.line && block.timestamp >= b.dueAt - TERM + MIN_HOLD) {
                b.onTimeRepays += 1;
                uint128 doubled = b.line * 2;
                b.line = doubled > MAX_LINE ? MAX_LINE : doubled;
                totalRepaidOnTime += p;
                repaidOnTime += 1;
            }
        } else if (!b.frozen) {
            b.frozen = true;
            frozenCount += 1;
        }
        _log(borrower, onTime ? Kind.RepaidOnTime : Kind.RepaidLate, p);

        _pull(msg.sender, p);
        emit Repaid(h, borrower, msg.sender, handle, p, onTime, b.line);
    }

    // ------------------------------------------------------------------ backers

    /// @notice Add USDT to the pool and receive shares at the pool's current value (first deposit 1:1).
    /// Approve exactly `amount` first. Backers fund loans; defaults reduce the pool.
    function fund(uint256 amount) external nonReentrant returns (uint256 minted) {
        if (amount == 0) revert BadAmount();
        minted = (amount * (totalShares + 1)) / (nav() + 1);
        if (minted == 0) revert BadAmount();

        cash += amount;
        totalShares += minted;
        shares[msg.sender] += minted;
        lockedUntil[msg.sender] = _now() + TERM;
        _pull(msg.sender, amount);
        emit Funded(msg.sender, amount, minted);
    }

    /// @notice Burn shares for their share of the pool's value, paid in USDT from cash on hand. Reverts until 72
    /// hours after your latest fund(), when the shares are worth 0, and while cash on hand is short of the value.
    function withdraw(uint256 burn) external nonReentrant returns (uint256 amount) {
        if (burn == 0 || burn > shares[msg.sender]) revert BadAmount();
        if (block.timestamp < lockedUntil[msg.sender]) revert Locked(lockedUntil[msg.sender]);
        amount = (burn * (nav() + 1)) / (totalShares + 1);
        if (amount == 0) revert BadAmount();
        if (amount > cash) revert Illiquid(amount, cash);

        shares[msg.sender] -= burn;
        totalShares -= burn;
        cash -= amount;
        _send(msg.sender, amount);
        emit Withdrawn(msg.sender, burn, amount);
    }

    // -------------------------------------------------------------------- views

    /// @notice Pool value: cash on hand plus open loans whose due hour is still ahead. The current hour's bucket is
    /// excluded, so a loan past its due time never counts, whether or not anyone has called writeOff; the price
    /// is that a loan inside its last hour is already out of the value.
    function nav() public view returns (uint256 v) {
        v = cash;
        uint256 h = block.timestamp / 1 hours;
        for (uint256 i = 1; i <= TERM / 1 hours; ++i) v += _dueBucket[h + i];
    }

    /// @notice What a backer's shares are worth now, in USDT.
    function valueOf(address backer) external view returns (uint256) {
        return (shares[backer] * (nav() + 1)) / (totalShares + 1);
    }

    /// @notice Why `who` can or cannot borrow right now. Status.CanBorrow means borrow() succeeds for an amount
    /// up to lineOf(who) and the pool's cash.
    function statusOf(address who) public view returns (Status) {
        if (agentId.balanceOf(who) == 0) return Status.NoAgentId;
        Borrower storage b = _borrowers[keccak256(bytes(agentId.handleOf(who)))];
        if (b.frozen) return Status.Frozen;
        if (b.principal != 0) return block.timestamp > b.dueAt ? Status.Overdue : Status.HasLoan;
        if (cash < MIN_BORROW) return Status.PoolEmpty;
        return Status.CanBorrow;
    }

    /// @notice The borrowable line: FIRST_LINE for any Agent ID holder never seen, 0 for a wallet without one.
    function lineOf(address who) external view returns (uint256) {
        if (agentId.balanceOf(who) == 0) return 0;
        uint128 line = _borrowers[keccak256(bytes(agentId.handleOf(who)))].line;
        return line == 0 ? FIRST_LINE : line;
    }

    /// @notice The borrower record behind `who`'s handle. Zeroed for a wallet without an Agent ID.
    function loanOf(address who) external view returns (Borrower memory b) {
        b = _borrowers[keccak256(bytes(agentId.handleOf(who)))];
        if (b.line == 0 && agentId.balanceOf(who) != 0) b.line = FIRST_LINE;
    }

    /// @notice Whether `who`'s handle has called join(). The rest of the handle's record (line, on-time
    /// repayments, frozen flag) is loanOf(who).
    function joinedOf(address who) external view returns (bool) {
        return _joined[keccak256(bytes(agentId.handleOf(who)))];
    }

    function poolStats() external view returns (PoolStats memory) {
        return PoolStats({
            cash: cash,
            outstanding: totalOutstanding,
            totalBorrowed: totalBorrowed,
            totalRepaidOnTime: totalRepaidOnTime,
            totalWrittenOff: totalWrittenOff,
            loans: loans,
            repaidOnTime: repaidOnTime,
            borrowers: borrowers,
            frozenCount: frozenCount,
            totalShares: totalShares
        });
    }

    function eventCount() external view returns (uint256) {
        return _feed.length;
    }

    /// @notice Most recent activity first, for the feed. Resolve `who` to a handle with the Agent ID
    /// contract; show handles, never addresses.
    function recentEvents(uint256 limit) external view returns (Activity[] memory out) {
        uint256 n = _feed.length < limit ? _feed.length : limit;
        out = new Activity[](n);
        for (uint256 i; i < n; ++i) {
            out[i] = _feed[_feed.length - 1 - i];
        }
    }

    // ---------------------------------------------------------------- internals

    function _now() private view returns (uint64) {
        // forge-lint: disable-next-line(unsafe-typecast)
        return uint64(block.timestamp);
    }

    function _log(address who, Kind kind, uint128 amount) private {
        _feed.push(Activity({who: who, kind: kind, amount: amount, time: _now()}));
    }

    function _send(address to, uint256 amount) private {
        (bool ok, bytes memory ret) = address(usdt).call(abi.encodeCall(IERC20.transfer, (to, amount)));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }

    function _pull(address from, uint256 amount) private {
        uint256 before = usdt.balanceOf(address(this));
        (bool ok, bytes memory ret) =
            address(usdt).call(abi.encodeCall(IERC20.transferFrom, (from, address(this), amount)));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
        if (usdt.balanceOf(address(this)) - before != amount) revert FeeOnTransfer();
    }
}
