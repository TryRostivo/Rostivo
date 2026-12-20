// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Minimal 3-of-5 attested score-root registry scaffold.
/// @dev This records score commitments only. Prize escrow, Merkle proof payout,
///      operator rotation, and bonded challenges remain to be implemented.
contract SeasonRootRegistry {
    uint8 public constant ATTESTER_COUNT = 5;
    uint8 public constant QUORUM = 3;
    uint64 public constant CHALLENGE_PERIOD = 18 hours;

    address public immutable owner;
    mapping(address => uint8) public attesterIndexPlusOne;
    mapping(uint256 => Season) public seasons;

    struct Season {
        bytes32 root;
        uint64 challengeEndsAt;
        uint8 approvals;
        bool challenged;
        bool finalized;
        bool voided;
    }

    event AttesterSet(address indexed attester, uint8 indexed index, bool enabled);
    event RootApproved(uint256 indexed seasonId, bytes32 indexed root, address attester, uint8 approvals);
    event ChallengeOpened(uint256 indexed seasonId, address indexed challenger);
    event RootResolved(uint256 indexed seasonId, bytes32 indexed root, bool voided);
    event SeasonFinalized(uint256 indexed seasonId, bytes32 indexed root);

    error Unauthorized();
    error InvalidAttester();
    error InvalidRoot();
    error WrongState();
    error ChallengeWindowOpen();
    error ChallengeNotOpen();

    constructor(address[5] memory initialAttesters) {
        owner = msg.sender;
        for (uint8 i; i < ATTESTER_COUNT; ++i) {
            address attester = initialAttesters[i];
            if (attester == address(0) || attesterIndexPlusOne[attester] != 0) revert InvalidAttester();
            attesterIndexPlusOne[attester] = i + 1;
            emit AttesterSet(attester, i, true);
        }
    }

    function approveRoot(uint256 seasonId, bytes32 root) external {
        uint8 index = attesterIndexPlusOne[msg.sender];
        if (index == 0) revert Unauthorized();
        if (root == bytes32(0)) revert InvalidRoot();
        Season storage season = seasons[seasonId];
        if (season.finalized || season.voided || season.challenged) revert WrongState();
        if (season.root == bytes32(0)) season.root = root;
        if (season.root != root) revert InvalidRoot();
        uint8 bit = uint8(1 << (index - 1));
        if (season.approvals & bit != 0) revert WrongState();
        season.approvals |= bit;
        uint8 count = _countApprovals(season.approvals);
        if (count >= QUORUM && season.challengeEndsAt == 0) {
            season.challengeEndsAt = uint64(block.timestamp) + CHALLENGE_PERIOD;
        }
        emit RootApproved(seasonId, root, msg.sender, count);
    }

    function challenge(uint256 seasonId) external {
        Season storage season = seasons[seasonId];
        if (season.challengeEndsAt == 0 || season.finalized || season.voided || season.challenged) revert WrongState();
        if (block.timestamp >= season.challengeEndsAt) revert ChallengeWindowOpen();
        season.challenged = true;
        emit ChallengeOpened(seasonId, msg.sender);
    }

    /// @dev Placeholder adjudication hook. Replace with the documented bonded dispute flow.
    function resolveChallenge(uint256 seasonId, bytes32 correctedRoot, bool voidSeason) external {
        if (msg.sender != owner) revert Unauthorized();
        Season storage season = seasons[seasonId];
        if (!season.challenged || season.finalized || season.voided) revert ChallengeNotOpen();
        if (!voidSeason && correctedRoot == bytes32(0)) revert InvalidRoot();
        season.challenged = false;
        season.root = correctedRoot;
        season.approvals = 0;
        season.challengeEndsAt = uint64(block.timestamp) + CHALLENGE_PERIOD;
        season.voided = voidSeason;
        emit RootResolved(seasonId, correctedRoot, voidSeason);
    }

    function finalize(uint256 seasonId) external {
        Season storage season = seasons[seasonId];
        if (season.finalized || season.voided || season.challenged || season.challengeEndsAt == 0) revert WrongState();
        if (block.timestamp < season.challengeEndsAt) revert ChallengeWindowOpen();
        season.finalized = true;
        emit SeasonFinalized(seasonId, season.root);
    }

    function _countApprovals(uint8 bits) private pure returns (uint8 count) {
        for (uint8 i; i < ATTESTER_COUNT; ++i) if (bits & (1 << i) != 0) ++count;
    }
}
