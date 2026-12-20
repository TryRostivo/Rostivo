// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SeasonRootRegistry} from "../src/SeasonRootRegistry.sol";

interface Vm {
    function envAddress(string calldata name) external returns (address);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
    function envUint(string calldata name) external returns (uint256);
}

contract DeploySeasonRootRegistry {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external returns (SeasonRootRegistry registry) {
        address[5] memory attesters;
        for (uint256 i; i < 5; ++i) {
            attesters[i] = vm.envAddress(string.concat("ATTESTER_", _toString(i + 1)));
        }
        vm.startBroadcast(vm.envUint("DEPLOYER_PRIVATE_KEY"));
        registry = new SeasonRootRegistry(attesters);
        vm.stopBroadcast();
    }

    function _toString(uint256 value) private pure returns (string memory) {
        if (value == 0) return "0";
        uint256 temp = value;
        uint256 digits;
        while (temp != 0) { ++digits; temp /= 10; }
        bytes memory buffer = new bytes(digits);
        while (value != 0) {
            buffer[--digits] = bytes1(uint8(48 + value % 10));
            value /= 10;
        }
        return string(buffer);
    }
}
