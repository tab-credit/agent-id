// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Read surface of the SPACE ID Agent ID contract on BNB Chain
/// (0x60b9262456de011f7d15a54cdd8c48baaa8b022f). One soulbound name.ai per Binance user.
interface IAgentID {
    function balanceOf(address owner) external view returns (uint256);
    function handleOf(address owner) external view returns (string memory);
    function ownerOfHandle(string calldata handle) external view returns (address);
}

interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title Handout
/// @notice Token drops that Agent ID holders claim once per human.
/// The claim ledger is keyed on the claimer's Agent ID handle, which is non-transferable and
/// issued once per Binance user, so one person gets one share no matter how many wallets they run.
/// A drop can be open to every Agent ID holder or addressed to a list of handles.
/// @dev No owner, no admin, no pause, no upgrade, no fee. Only a drop's creator can touch its
/// unclaimed remainder, and only after its deadline. Fee-on-transfer tokens are rejected at
/// creation; rebasing tokens are not supported.
contract Handout {
    IAgentID public immutable agentId;

    uint256 public constant MAX_DURATION = 365 days;
    uint256 public constant MAX_TITLE_BYTES = 80;
    uint256 public constant MAX_HANDLES = 500;

    struct Drop {
        address creator;
        uint64 deadline;
        uint32 maxClaims;
        uint32 claimed;
        address token; // address(0) = native BNB
        bool handleList;
        bool reclaimed;
        uint128 amountPerClaim;
        string title;
    }

    struct ClaimRecord {
        address claimer;
        uint32 dropId;
        uint64 time;
    }

    Drop[] private _drops;
    ClaimRecord[] private _claims;

    /// dropId => keccak256(handle) => claimed
    mapping(uint256 => mapping(bytes32 => bool)) public claimedBy;
    /// dropId => keccak256(handle) => on the drop's handle list
    mapping(uint256 => mapping(bytes32 => bool)) public listed;
    /// keccak256(handle) => has claimed any drop
    mapping(bytes32 => bool) public served;
    uint256 public uniqueHumans;
    uint256 private _lock = 1;

    enum Status {
        Claimable,
        NoDrop,
        Expired,
        Reclaimed,
        Exhausted,
        NoAgentId,
        NotListed,
        AlreadyClaimed
    }

    event DropCreated(
        uint256 indexed dropId,
        address indexed creator,
        address indexed token,
        uint256 amountPerClaim,
        uint256 maxClaims,
        uint256 deadline,
        bool handleList,
        string title
    );
    event Claimed(uint256 indexed dropId, address indexed claimer, bytes32 indexed handleHash, string handle, uint256 amount);
    event Reclaimed(uint256 indexed dropId, address indexed creator, uint256 amount);

    error BadParams();
    error WrongValue();
    error TransferFailed();
    error FeeOnTransfer();
    error DuplicateHandle();
    error NotCreator();
    error NotYet();
    error NotClaimable(Status status);
    error UnknownHandle(string handle);
    error Reentrant();

    modifier nonReentrant() {
        if (_lock != 1) revert Reentrant();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor(IAgentID agentId_) {
        agentId = agentId_;
    }

    /// @notice Fund a drop. Send BNB as msg.value for a native drop, or approve exactly
    /// amountPerClaim * maxClaims of the token first.
    /// @param handles Empty for a drop open to every Agent ID holder. Otherwise only these handles
    /// (without ".ai") can claim, and maxClaims must equal handles.length. Each must already be a
    /// registered Agent ID, so a typo or an unclaimed name can never lock a share.
    function createDrop(
        address token,
        uint128 amountPerClaim,
        uint32 maxClaims,
        uint64 deadline,
        string calldata title,
        string[] calldata handles
    ) external payable nonReentrant returns (uint256 dropId) {
        if (
            amountPerClaim == 0 || maxClaims == 0 || deadline <= block.timestamp
                || deadline > block.timestamp + MAX_DURATION || bytes(title).length > MAX_TITLE_BYTES
                || handles.length > MAX_HANDLES || (handles.length != 0 && handles.length != maxClaims)
        ) revert BadParams();

        dropId = _drops.length;
        if (dropId > type(uint32).max) revert BadParams();
        for (uint256 i; i < handles.length; ++i) {
            if (agentId.ownerOfHandle(handles[i]) == address(0)) revert UnknownHandle(handles[i]);
            bytes32 h = keccak256(bytes(handles[i]));
            if (listed[dropId][h]) revert DuplicateHandle();
            listed[dropId][h] = true;
        }

        _drops.push(
            Drop({
                creator: msg.sender,
                deadline: deadline,
                maxClaims: maxClaims,
                claimed: 0,
                token: token,
                handleList: handles.length != 0,
                reclaimed: false,
                amountPerClaim: amountPerClaim,
                title: title
            })
        );

        uint256 total = uint256(amountPerClaim) * maxClaims;
        if (token == address(0)) {
            if (msg.value != total) revert WrongValue();
        } else {
            if (msg.value != 0) revert WrongValue();
            uint256 before = IERC20(token).balanceOf(address(this));
            _pull(token, msg.sender, total);
            if (IERC20(token).balanceOf(address(this)) - before != total) revert FeeOnTransfer();
        }

        emit DropCreated(dropId, msg.sender, token, amountPerClaim, maxClaims, deadline, handles.length != 0, title);
    }

    /// @notice Claim one share of a drop. The caller must hold an Agent ID; each handle claims once.
    function claim(uint256 dropId) external nonReentrant {
        Status s = statusOf(dropId, msg.sender);
        if (s != Status.Claimable) revert NotClaimable(s);

        Drop storage d = _drops[dropId];
        string memory handle = agentId.handleOf(msg.sender);
        bytes32 h = keccak256(bytes(handle));

        claimedBy[dropId][h] = true;
        d.claimed += 1;
        if (!served[h]) {
            served[h] = true;
            uniqueHumans += 1;
        }
        // forge-lint: disable-next-line(unsafe-typecast)
        _claims.push(ClaimRecord({claimer: msg.sender, dropId: uint32(dropId), time: uint64(block.timestamp)}));

        uint256 amount = d.amountPerClaim;
        _send(d.token, msg.sender, amount);
        emit Claimed(dropId, msg.sender, h, handle, amount);
    }

    /// @notice Creator takes back the unclaimed remainder once the deadline has passed.
    function reclaim(uint256 dropId) external nonReentrant {
        if (dropId >= _drops.length) revert NotClaimable(Status.NoDrop);
        Drop storage d = _drops[dropId];
        if (msg.sender != d.creator) revert NotCreator();
        if (block.timestamp <= d.deadline) revert NotYet();
        if (d.reclaimed) revert NotClaimable(Status.Reclaimed);

        d.reclaimed = true;
        uint256 amount = uint256(d.maxClaims - d.claimed) * d.amountPerClaim;
        if (amount != 0) _send(d.token, d.creator, amount);
        emit Reclaimed(dropId, d.creator, amount);
    }

    /// @notice Why `who` can or cannot claim `dropId` right now. Status.Claimable means claim() succeeds.
    function statusOf(uint256 dropId, address who) public view returns (Status) {
        if (dropId >= _drops.length) return Status.NoDrop;
        Drop storage d = _drops[dropId];
        if (d.reclaimed) return Status.Reclaimed;
        if (block.timestamp > d.deadline) return Status.Expired;
        if (d.claimed >= d.maxClaims) return Status.Exhausted;
        if (agentId.balanceOf(who) == 0) return Status.NoAgentId;
        bytes32 h = keccak256(bytes(agentId.handleOf(who)));
        if (d.handleList && !listed[dropId][h]) return Status.NotListed;
        if (claimedBy[dropId][h]) return Status.AlreadyClaimed;
        return Status.Claimable;
    }

    function dropCount() external view returns (uint256) {
        return _drops.length;
    }

    function getDrop(uint256 dropId) external view returns (Drop memory) {
        return _drops[dropId];
    }

    function claimCount() external view returns (uint256) {
        return _claims.length;
    }

    /// @notice Most recent claims first, for the claim feed.
    function recentClaims(uint256 limit) external view returns (ClaimRecord[] memory out) {
        uint256 n = _claims.length < limit ? _claims.length : limit;
        out = new ClaimRecord[](n);
        for (uint256 i; i < n; ++i) {
            out[i] = _claims[_claims.length - 1 - i];
        }
    }

    function _send(address token, address to, uint256 amount) private {
        if (token == address(0)) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            (bool ok, bytes memory ret) = token.call(abi.encodeCall(IERC20.transfer, (to, amount)));
            if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
        }
    }

    function _pull(address token, address from, uint256 amount) private {
        (bool ok, bytes memory ret) = token.call(abi.encodeCall(IERC20.transferFrom, (from, address(this), amount)));
        if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }
}
