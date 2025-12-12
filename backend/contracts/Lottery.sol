// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

contract Lottery {
    address public manager;
    address[] public players;
    uint256 public lotteryRound;
    uint256 public entryFee;              
    uint256 public lotteryStartTime;
    uint256 public lotteryEndTime;        // absolute end time (UNIX timestamp)
    bool public lotteryActive;

    // Store last winner & prize
    address public lastWinner;
    uint256 public lastPrize;

    // Round history
    struct Round {
        uint256 roundId;
        address winner;
        uint256 prize;
        address[] players;
        uint256 endTime;
    }
    
    mapping(uint256 => Round) public rounds;
    uint256[] public roundIds;

    // Events
    event LotteryEntered(address indexed player, uint256 round, uint256 timestamp);
    event WinnerPicked(address indexed winner, uint256 amount, uint256 round, uint256 timestamp);
    event LotteryRoundStarted(uint256 round, uint256 startTime, uint256 endTime, uint256 entryFee);

    constructor() {
        manager = msg.sender;
        lotteryRound = 0; // No round yet
        lotteryActive = false; // Inactive until explicitly started
    }

    function enter() public payable {
        require(lotteryActive, "Lottery is not active");
        require(msg.value == entryFee, "Incorrect ETH sent");
        require(msg.sender != manager, "Manager cannot participate");
        require(block.timestamp < lotteryEndTime, "Lottery round has ended");

        players.push(msg.sender);
        emit LotteryEntered(msg.sender, lotteryRound, block.timestamp);
    }

    function getBalance() public view returns (uint256) {
        return address(this).balance;
    }

    function hasRoundEnded() public view returns (bool) {
        return block.timestamp >= lotteryEndTime;
    }

    function getTimeRemaining() public view returns (uint256) {
        if (block.timestamp >= lotteryEndTime) {
            return 0;
        }
        return lotteryEndTime - block.timestamp;
    }

    function random() private view returns (uint256) {
        return uint256(keccak256(abi.encodePacked(
            block.timestamp,
            block.prevrandao,
            blockhash(block.number - 1),
            players.length,
            address(this).balance
        )));
    }

    function pickWinner() public {
        require(players.length > 0, "Not enough players");
        require(hasRoundEnded(), "Lottery round has not ended yet");

        uint256 index = random() % players.length;
        address winner = players[index];
        uint256 prize = address(this).balance;

        payable(winner).transfer(prize);

        lastWinner = winner;
        lastPrize = prize;

        // Store round history
        Round storage newRound = rounds[lotteryRound];
        newRound.roundId = lotteryRound;
        newRound.winner = winner;
        newRound.prize = prize;
        newRound.endTime = lotteryEndTime;
        
        // Copy players array to preserve it for history
        for (uint256 i = 0; i < players.length; i++) {
            newRound.players.push(players[i]);
        }
        
        roundIds.push(lotteryRound);

        emit WinnerPicked(winner, prize, lotteryRound, block.timestamp);

        // Reset for next round
        delete players;
        lotteryActive = false; // Manager must start next round
    }

    function startNewRound(uint256 _entryFeeInEth, uint256 _endTimestamp) public restricted {
        require(!lotteryActive, "A round is already active");
        require(_endTimestamp > block.timestamp, "End time must be in the future");
        require(_entryFeeInEth > 0, "Entry fee must be positive");

        lotteryRound++;
        entryFee = _entryFeeInEth * 1 ether;
        lotteryStartTime = block.timestamp;
        lotteryEndTime = _endTimestamp;
        lotteryActive = true;

        emit LotteryRoundStarted(lotteryRound, lotteryStartTime, lotteryEndTime, entryFee);
    }

    function getRound(uint256 _roundId) public view returns (
        uint256 roundId,
        address winner,
        uint256 prize,
        uint256 playerCount,
        uint256 endTime
    ) {
        Round storage round = rounds[_roundId];
        return (
            round.roundId,
            round.winner,
            round.prize,
            round.players.length,
            round.endTime
        );
    }

    function getTotalRounds() public view returns (uint256) {
        return roundIds.length;
    }

    modifier restricted() {
        require(msg.sender == manager, "Only manager can call this");
        _;
    }

    function getPlayers() public view returns (address[] memory) {
        return players;
    }

    function getPlayerCount() public view returns (uint256) {
        return players.length;
    }
}
