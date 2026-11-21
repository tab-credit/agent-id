import { parseAbi } from 'viem';

export const handoutAbi = parseAbi([
  'function createDrop(address token, uint128 amountPerClaim, uint32 maxClaims, uint64 deadline, string title, string[] handles) payable returns (uint256)',
  'function claim(uint256 dropId)',
  'function reclaim(uint256 dropId)',
  'function statusOf(uint256 dropId, address who) view returns (uint8)',
  'function dropCount() view returns (uint256)',
  'function getDrop(uint256 dropId) view returns ((address creator, uint64 deadline, uint32 maxClaims, uint32 claimed, address token, bool handleList, bool reclaimed, uint128 amountPerClaim, string title))',
  'function claimCount() view returns (uint256)',
  'function uniqueHumans() view returns (uint256)',
  'function recentClaims(uint256 limit) view returns ((address claimer, uint32 dropId, uint64 time)[])',
  'function claimedBy(uint256 dropId, bytes32 handleHash) view returns (bool)',
  'function agentId() view returns (address)',
  'event DropCreated(uint256 indexed dropId, address indexed creator, address indexed token, uint256 amountPerClaim, uint256 maxClaims, uint256 deadline, bool handleList, string title)',
  'event Claimed(uint256 indexed dropId, address indexed claimer, bytes32 indexed handleHash, string handle, uint256 amount)',
  'event Reclaimed(uint256 indexed dropId, address indexed creator, uint256 amount)',
  'error BadParams()',
  'error WrongValue()',
  'error TransferFailed()',
  'error FeeOnTransfer()',
  'error DuplicateHandle()',
  'error NotCreator()',
  'error NotYet()',
  'error NotClaimable(uint8 status)',
]);

export const agentIdAbi = parseAbi([
  'function handleOf(address owner) view returns (string)',
  'function balanceOf(address owner) view returns (uint256)',
  'function isValidHandle(string handle) view returns (bool)',
]);

export const erc20Abi = parseAbi([
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address account) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
]);
