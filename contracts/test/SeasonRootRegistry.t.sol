// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SeasonRootRegistry} from "../src/SeasonRootRegistry.sol";

contract AttesterCaller {
    function approve(SeasonRootRegistry registry, uint256 seasonId, bytes32 root) external {
        registry.approveRoot(seasonId, root);
    }
}

contract SeasonRootRegistryTest {
    SeasonRootRegistry private registry;
    AttesterCaller[5] private attesters;

    function setUp() public {
        address[5] memory addresses;
        for (uint256 i; i < 5; ++i) {
            attesters[i] = new AttesterCaller();
            addresses[i] = address(attesters[i]);
        }
        registry = new SeasonRootRegistry(addresses);
    }

    function testThreeAttestersOpenChallengeWindow() public {
        bytes32 root = keccak256("week-1-score-root");
        for (uint256 i; i < 3; ++i) {
            attesters[i].approve(registry, 1, root);
        }
        (bytes32 storedRoot, uint64 endsAt, uint8 approvals,, bool finalized, bool voided) = registry.seasons(1);
        require(storedRoot == root, "root mismatch");
        require(endsAt > 0 && approvals == 7, "quorum not recorded");
        require(!finalized && !voided, "season unexpectedly settled");
    }

    function testNonAttesterCannotApprove() public {
        (bool ok,) = address(registry).call(abi.encodeCall(registry.approveRoot, (1, keccak256("root"))));
        require(!ok, "non-attester approved root");
    }

}
