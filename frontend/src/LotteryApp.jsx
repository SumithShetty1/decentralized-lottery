import React, { useEffect, useState } from "react";
import Web3 from "web3";
import LotteryArtifact from "./Lottery.json";

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS;

function LotteryApp() {
  const [web3, setWeb3] = useState(null);
  const [contract, setContract] = useState(null);
  const [managerAddress, setManagerAddress] = useState("");
  const [account, setAccount] = useState("");
  const [accounts, setAccounts] = useState([]);
  const [players, setPlayers] = useState([]);
  const [balance, setBalance] = useState("0");
  const [isManager, setIsManager] = useState(false);
  const [isContractDeployed, setIsContractDeployed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lotteryRound, setLotteryRound] = useState(1);
  const [lotteryEndTime, setLotteryEndTime] = useState(0);
  const [lotteryActive, setLotteryActive] = useState(true);
  const [entryFee, setEntryFee] = useState("0");
  const [autoPickTriggered, setAutoPickTriggered] = useState(false);
  const [lastWinner, setLastWinner] = useState("");
  const [lastPrize, setLastPrize] = useState("0");
  const [didIWin, setDidIWin] = useState(false);
  const [winAmount, setWinAmount] = useState("0");
  const [roundHistory, setRoundHistory] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [showRoundHistory, setShowRoundHistory] = useState(false);
  const [showTransactions, setShowTransactions] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [eventHistory, setEventHistory] = useState({
    playerContributions: [],
    winnerHistory: []
  });
  const [showEventHistory, setShowEventHistory] = useState(false);

  // Manager input states
  const [newEntryFee, setNewEntryFee] = useState("");
  const [newEndTime, setNewEndTime] = useState("");

  const loadEventHistory = async (contractInstance, web3Instance) => {
    try {
      console.log("Loading event history from blockchain...");

      // Get all LotteryEntered events
      const enterEvents = await contractInstance.getPastEvents('LotteryEntered', {
        fromBlock: 0,
        toBlock: 'latest'
      });

      // Get all WinnerPicked events  
      const winnerEvents = await contractInstance.getPastEvents('WinnerPicked', {
        fromBlock: 0,
        toBlock: 'latest'
      });

      console.log(`Found ${enterEvents.length} enter events`);
      console.log(`Found ${winnerEvents.length} winner events`);

      // Process enter events
      const playerContributions = enterEvents.map(event => ({
        player: event.returnValues.player,
        round: parseInt(event.returnValues.round),
        timestamp: new Date(parseInt(event.returnValues.timestamp) * 1000),
        transactionHash: event.transactionHash,
        type: 'Entry'
      }));

      // Process winner events
      const winnerHistory = winnerEvents.map(event => ({
        winner: event.returnValues.winner,
        amount: web3Instance.utils.fromWei(event.returnValues.amount, 'ether'),
        round: parseInt(event.returnValues.round),
        timestamp: new Date(parseInt(event.returnValues.timestamp) * 1000),
        transactionHash: event.transactionHash,
        type: 'Winner'
      }));

      return {
        playerContributions,
        winnerHistory
      };
    } catch (err) {
      console.error("❌ Error loading event history:", err);
      return { playerContributions: [], winnerHistory: [] };
    }
  };

  const refreshData = async (contractInstance, web3Instance) => {
    try {
      setError("");
      const playerList = await contractInstance.methods.getPlayers().call();
      setPlayers(playerList);

      const bal = await web3Instance.eth.getBalance(CONTRACT_ADDRESS);
      setBalance(web3Instance.utils.fromWei(bal, "ether"));

      // Get manager address from contract
      const managerAddr = await contractInstance.methods.manager().call();
      setManagerAddress(managerAddr);

      // Check if current account is manager
      setIsManager(account.toLowerCase() === managerAddr.toLowerCase());

      // Get additional contract data
      const round = await contractInstance.methods.lotteryRound().call();
      setLotteryRound(round);

      const active = await contractInstance.methods.lotteryActive().call();
      setLotteryActive(active);

      const endTime = await contractInstance.methods.lotteryEndTime().call();
      setLotteryEndTime(Number(endTime));

      // Get current entry fee
      const entryFeeWei = await contractInstance.methods.entryFee().call();
      const entryFeeEth = web3Instance.utils.fromWei(entryFeeWei, "ether");
      setEntryFee(entryFeeEth);
      setNewEntryFee(entryFeeEth);

      // Get last winner and prize
      try {
        const winner = await contractInstance.methods.lastWinner().call();
        const prizeWei = await contractInstance.methods.lastPrize().call();
        const prizeEth = web3Instance.utils.fromWei(prizeWei, "ether");

        setLastWinner(winner);
        setLastPrize(prizeEth);

        // Check if current user won
        const userWon = winner.toLowerCase() === account.toLowerCase();
        setDidIWin(userWon);
        if (userWon) {
          setWinAmount(prizeEth);
        }
      } catch (err) {
        console.log("Could not fetch winner data (might be first round)");
        setDidIWin(false);
      }

      // Load round history
      await loadRoundHistory(contractInstance, web3Instance);

      // Load event history for transparency
      const events = await loadEventHistory(contractInstance, web3Instance);
      setEventHistory(events);

    } catch (err) {
      console.error("❌ Error refreshing data:", err);
      setError("Failed to refresh data: " + err.message);
    }
  };

  const loadRoundHistory = async (contractInstance, web3Instance) => {
    try {
      const roundsCount = await contractInstance.methods.getTotalRounds().call();
      const history = [];

      for (let i = 1; i <= roundsCount; i++) {
        try {
          const roundData = await contractInstance.methods.getRound(i).call();
          history.push({
            roundId: roundData[0],
            winner: roundData[1],
            prize: web3Instance.utils.fromWei(roundData[2], "ether"),
            playerCount: roundData[3],
            endTime: Number(roundData[4])
          });
        } catch (err) {
          console.log("Could not load round", i, err);
        }
      }

      setRoundHistory(history.reverse()); // Show most recent first
    } catch (err) {
      console.log("Could not load round history", err);
    }
  };

  // Format time remaining
  const formatTimeRemaining = (seconds) => {
    const secs = Number(seconds);
    if (secs <= 0) return "Round ended";
    const days = Math.floor(secs / (3600 * 24));
    const hours = Math.floor((secs % (3600 * 24)) / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    return `${hours}h ${minutes}m ${s}s`;
  };

  // Format end date
  const formatEndDate = (timestamp) => {
    if (!timestamp || timestamp === 0) return "Not set";
    return new Date(timestamp * 1000).toLocaleString();
  };

  // Update time remaining every second
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Math.floor(Date.now() / 1000);
      const remaining = Math.max(0, lotteryEndTime - now);
      setTimeRemaining(remaining);
    }, 1000);

    return () => clearInterval(timer);
  }, [lotteryEndTime]);

  // Auto pick winner when time runs out
  useEffect(() => {
    const autoPickWinner = async () => {
      const currentTimeRemaining = Math.max(0, lotteryEndTime - Math.floor(Date.now() / 1000));

      if (lotteryActive && contract && currentTimeRemaining === 0 && players.length > 0 && !autoPickTriggered) {
        try {
          console.log("⏰ Time's up! Ready to pick winner...");
          setAutoPickTriggered(true);

          await contract.methods.pickWinner().send({
            from: account,
            gas: 300000,
            gasPrice: await web3.eth.getGasPrice(),
          });

          alert("🎉 Winner has been selected!");
          await refreshData(contract, web3);
        } catch (err) {
          console.error("❌ Pick winner error:", err);
          if (err.message.includes("user rejected transaction")) {
            setError("Transaction was rejected by user");
          } else {
            setError("Failed to pick winner: " + err.message);
          }
        } finally {
          setAutoPickTriggered(false);
        }
      }
    };

    // Only run if we have all the necessary data
    if (contract && web3 && account) {
      autoPickWinner();
    }
  }, [lotteryEndTime]); // Only depend on lotteryEndTime

  useEffect(() => {
    const init = async () => {
      try {
        if (!window.ethereum) {
          alert("MetaMask not found! Please install it.");
          return;
        }

        const web3Instance = new Web3(window.ethereum);

        // Check if contract is deployed
        try {
          const code = await web3Instance.eth.getCode(CONTRACT_ADDRESS);
          if (code === '0x') {
            setIsContractDeployed(false);
            setError("Contract not deployed at address: " + CONTRACT_ADDRESS);
            return;
          }
          setIsContractDeployed(true);
        } catch (err) {
          setIsContractDeployed(false);
          setError("Error checking contract: " + err.message);
          return;
        }

        await window.ethereum.request({ method: "eth_requestAccounts" });
        const accs = await web3Instance.eth.getAccounts();

        const contractInstance = new web3Instance.eth.Contract(
          LotteryArtifact.abi,
          CONTRACT_ADDRESS
        );

        setWeb3(web3Instance);
        setContract(contractInstance);
        setAccounts(accs);
        setAccount(accs[0]);

        await refreshData(contractInstance, web3Instance);

        // Listen for account changes
        window.ethereum.on("accountsChanged", (accs) => {
          setAccounts(accs);
          setAccount(accs[0] || "");
        });

        window.ethereum.on("chainChanged", () => {
          window.location.reload();
        });
      } catch (err) {
        setError("Failed to initialize app: " + err.message);
      }
    };

    init();

    return () => {
      if (window.ethereum?.removeListener) {
        window.ethereum.removeListener("accountsChanged", () => { });
        window.ethereum.removeListener("chainChanged", () => { });
      }
    };
  }, []);

  useEffect(() => {
    if (contract && web3 && account) {
      refreshData(contract, web3);
    }
  }, [account, contract, web3]);

  const enterLottery = async () => {
    if (loading) return;

    try {
      setLoading(true);
      setError("");

      const currentEntryFee = await contract.methods.entryFee().call();
      const transaction = await contract.methods.enter().send({
        from: account,
        value: currentEntryFee,
        gas: 300000,
        gasPrice: await web3.eth.getGasPrice(),
      });

      // Store transaction
      setRecentTransactions(prev => [{
        hash: transaction.transactionHash,
        type: 'Enter Lottery',
        timestamp: Date.now()
      }, ...prev].slice(0, 10)); // Keep only last 10 transactions

      alert("✅ You have entered the lottery!");
      await refreshData(contract, web3);
    } catch (err) {
      setError("Transaction failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const pickWinner = async () => {
    if (loading) return;

    try {
      setLoading(true);
      setError("");

      const transaction = await contract.methods.pickWinner().send({
        from: account,
        gas: 300000,
        gasPrice: await web3.eth.getGasPrice(),
      });

      // Store transaction
      setRecentTransactions(prev => [{
        hash: transaction.transactionHash,
        type: 'Pick Winner',
        timestamp: Date.now()
      }, ...prev].slice(0, 10));

      alert("🎉 Winner has been picked!");
      await refreshData(contract, web3);

      setError(`✅ Winner picked! Transaction hash: ${transaction.transactionHash}`);
    } catch (err) {
      setError("Transaction failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const startNewRound = async () => {
    if (loading) return;

    try {
      setLoading(true);
      setError("");

      if (!newEntryFee || isNaN(newEntryFee) || Number(newEntryFee) <= 0) {
        setError("Please enter a valid entry fee");
        setLoading(false);
        return;
      }

      if (!newEndTime) {
        setError("Please enter an end time for the new round");
        setLoading(false);
        return;
      }

      const endTimestamp = Math.floor(new Date(newEndTime).getTime() / 1000);
      const entryFeeNumber = Number(newEntryFee);

      const transaction = await contract.methods.startNewRound(entryFeeNumber, endTimestamp).send({
        from: account,
        gas: 500000,
        gasPrice: await web3.eth.getGasPrice(),
      });

      // Store transaction
      setRecentTransactions(prev => [{
        hash: transaction.transactionHash,
        type: 'Start New Round',
        timestamp: Date.now()
      }, ...prev].slice(0, 10));

      alert("🔄 New round started!");
      setNewEndTime("");
      await refreshData(contract, web3);
    } catch (err) {
      setError("Failed to start new round: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSwitch = async (e) => {
    const newAcc = e.target.value;
    setAccount(newAcc);
    if (contract && web3) {
      await refreshData(contract, web3);
    }
  };

  const resetError = () => {
    setError("");
  };

  if (!isContractDeployed) {
    return (
      <div style={{ padding: "20px", maxWidth: "600px", margin: "0 auto" }}>
        <h2>🎲 Blockchain Lottery</h2>
        <div style={{ color: "red", padding: "10px", backgroundColor: "#ffeeee", borderRadius: "5px" }}>
          <p>⚠️ Contract not deployed at address: {CONTRACT_ADDRESS}</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "20px", maxWidth: "1200px", margin: "0 auto", fontFamily: "Arial, sans-serif" }}>
      <h2 style={{ color: "#2c3e50", textAlign: "center", marginBottom: "30px" }}>
        🎲 Blockchain Lottery (Round {lotteryRound})
      </h2>

      {error && (
        <div style={{
          color: error.includes("✅") ? "green" : "red",
          padding: "15px",
          backgroundColor: error.includes("✅") ? "#eeffee" : "#ffeeee",
          borderRadius: "8px",
          marginBottom: "20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          border: error.includes("✅") ? "1px solid #c3e6cb" : "1px solid #f5c6cb"
        }}>
          <span style={{ flex: 1 }}>{error}</span>
          <button onClick={resetError} style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: "18px",
            padding: "5px"
          }}>
            ✕
          </button>
        </div>
      )}

      {/* Personal Win Notification */}
      {didIWin && (
        <div style={{
          backgroundColor: "#FFD700",
          color: "#000",
          padding: "20px",
          borderRadius: "8px",
          marginBottom: "20px",
          textAlign: "center",
          border: "3px solid #FFC400",
          boxShadow: "0 4px 8px rgba(0,0,0,0.1)"
        }}>
          <h3 style={{ margin: "0 0 15px 0", fontSize: "24px" }}>🎊 YOU WON! 🎊</h3>
          <p style={{ margin: "5px 0", fontSize: "18px", fontWeight: "bold" }}>
            Congratulations! You won {winAmount} ETH!
          </p>
          <p style={{ margin: "5px 0", fontSize: "14px", opacity: 0.8 }}>
            The prize has been automatically sent to your wallet
          </p>
        </div>
      )}

      {/* Winner Announcement */}
      {lastWinner && lastWinner !== "0x0000000000000000000000000000000000000000" && !didIWin && (
        <div style={{
          backgroundColor: "#4CAF50",
          color: "white",
          padding: "20px",
          borderRadius: "8px",
          marginBottom: "20px",
          textAlign: "center",
          boxShadow: "0 4px 8px rgba(0,0,0,0.1)"
        }}>
          <h3 style={{ margin: "0 0 15px 0", fontSize: "24px" }}>🎉 Winner Announcement!</h3>
          <p style={{ margin: "8px 0", fontSize: "18px" }}>
            <strong>Winner:</strong> {lastWinner}
          </p>
          <p style={{ margin: "8px 0", fontSize: "18px" }}>
            <strong>Prize:</strong> {lastPrize} ETH
          </p>
          <p style={{ margin: "8px 0", fontSize: "14px", opacity: 0.9 }}>
            Congratulations to the winner! 🎊
          </p>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginBottom: "20px" }}>
        {/* Current Round Info */}
        <div style={{
          backgroundColor: lotteryActive ? "#d4edda" : "#f8d7da",
          padding: "20px",
          borderRadius: "8px",
          border: `2px solid ${lotteryActive ? "#c3e6cb" : "#f5c6cb"}`,
          textAlign: "center"
        }}>
          <h3 style={{ margin: "0 0 15px 0", color: lotteryActive ? "#155724" : "#721c24" }}>
            {lotteryActive ? "✅ LOTTERY ACTIVE" : "⏸️ LOTTERY PAUSED"}
          </h3>
          <div style={{ display: "grid", gap: "10px" }}>
            <div>
              <strong>Time remaining:</strong><br />
              <span style={{ fontSize: "18px", fontWeight: "bold" }}>
                {formatTimeRemaining(timeRemaining)}
              </span>
            </div>
            <div>
              <strong>Round ends:</strong><br />
              <span>{formatEndDate(lotteryEndTime)}</span>
            </div>
            <div>
              <strong>Entry fee:</strong><br />
              <span style={{ fontSize: "18px", fontWeight: "bold" }}>{entryFee} ETH</span>
            </div>
            {timeRemaining === 0 && players.length > 1 && (
              <div style={{ color: "#155724", fontWeight: "bold" }}>
                ⏰ Round ended! Ready to pick winner...
              </div>
            )}
          </div>
        </div>

        {/* Account Info */}
        <div style={{
          backgroundColor: "#f8f9fa",
          padding: "20px",
          borderRadius: "8px",
          border: "1px solid #e9ecef"
        }}>
          <h3 style={{ margin: "0 0 15px 0", color: "#495057" }}>ℹ️ Account Info</h3>
          <div style={{ display: "grid", gap: "8px" }}>
            <div>
              <strong>Your Account:</strong> {account}
            </div>
            <div>
              <strong>Manager: </strong>
              <span style={{
                fontWeight: isManager ? "bold" : "normal",
                color: isManager ? "#28a745" : "inherit"
              }}>
                {managerAddress ? managerAddress : "Loading..."}
              </span>
              {isManager && <span style={{ color: "#28a745", marginLeft: "5px" }}>(You)</span>}
            </div>
            <div>
              <strong>Contract Balance:</strong> {balance} ETH
            </div>
            <div>
              <strong>Your Role:</strong> {isManager ? "✅ Manager" : "🎯 Player"}
            </div>
            {lastWinner && (
              <div>
                <strong>Your Status:</strong> {didIWin ? "🎉 Winner!" : "Not winner this round"}
              </div>
            )}
            <div>
              <strong>Current Players:</strong> {players.length}
            </div>
          </div>
        </div>
      </div>

      {/* Current Players */}
      <div style={{
        backgroundColor: "#e8f4f8",
        padding: "20px",
        borderRadius: "8px",
        marginBottom: "20px",
        border: "1px solid #b8daff"
      }}>
        <h3 style={{ margin: "0 0 15px 0", color: "#2c3e50" }}>
          👥 Current Players ({players.length})
        </h3>
        {players.length > 0 ? (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
            gap: '160px',
            maxHeight: '200px',
            overflowY: 'auto',
            padding: '10px',
            backgroundColor: 'white',
            borderRadius: '5px',
            border: '1px solid #ced4da'
          }}>
            {players.map((player, index) => (
              <div key={index} style={{
                width: "340px",
                padding: "10px",
                backgroundColor: player.toLowerCase() === account.toLowerCase() ? "#d4edda" : "#f8f9fa",
                borderRadius: "5px",
                border: "1px solid #dee2e6",
                textAlign: "center",
                fontSize: "14px",
                fontWeight: player.toLowerCase() === account.toLowerCase() ? "bold" : "normal"
              }}>
                {player}
                {player.toLowerCase() === account.toLowerCase() && (
                  <div style={{ color: "#28a745", fontSize: "12px", marginTop: "5px" }}>
                    (You)
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p style={{ textAlign: "center", color: "#6c757d", margin: "20px 0" }}>
            No players have entered yet. Be the first to join!
          </p>
        )}
      </div>

      {/* Action Buttons */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px", marginBottom: "20px" }}>
        {!isManager && (
          <button
            onClick={enterLottery}
            disabled={!contract || loading || !lotteryActive || timeRemaining === 0}
            style={{
              padding: "15px",
              backgroundColor: !lotteryActive || timeRemaining === 0 ? "#95a5a6" : loading ? "#95a5a6" : "#28a745",
              color: "white",
              border: "none",
              borderRadius: "8px",
              cursor: !contract || loading || !lotteryActive || timeRemaining === 0 ? "not-allowed" : "pointer",
              fontSize: "16px",
              fontWeight: "bold",
              transition: "background-color 0.2s"
            }}
            onMouseOver={(e) => {
              if (!e.target.disabled) e.target.style.backgroundColor = "#218838";
            }}
            onMouseOut={(e) => {
              if (!e.target.disabled) e.target.style.backgroundColor = "#28a745";
            }}
          >
            {loading ? "⏳ Processing..." : `🎯 Enter Lottery (${entryFee} ETH)`}
          </button>
        )}

        {timeRemaining === 0 && players.length > 1 && (
          <button
            onClick={pickWinner}
            disabled={!contract || loading}
            style={{
              padding: "15px",
              backgroundColor: loading ? "#95a5a6" : "#dc3545",
              color: "white",
              border: "none",
              borderRadius: "8px",
              cursor: !contract || loading ? "not-allowed" : "pointer",
              fontSize: "16px",
              fontWeight: "bold",
              transition: "background-color 0.2s"
            }}
            onMouseOver={(e) => {
              if (!e.target.disabled) e.target.style.backgroundColor = "#c82333";
            }}
            onMouseOut={(e) => {
              if (!e.target.disabled) e.target.style.backgroundColor = "#dc3545";
            }}
          >
            {loading ? "⏳ Processing..." : "🏆 Pick Winner Now!"}
          </button>
        )}
      </div>

      {/* Manager Controls */}
      {isManager && (
        <div style={{
          backgroundColor: "#e9ecef",
          padding: "20px",
          borderRadius: "8px",
          marginBottom: "20px",
          border: "1px solid #dee2e6"
        }}>
          <h3 style={{ margin: "0 0 15px 0", color: "#495057" }}>⚙️ Manager Controls</h3>
          <div style={{ display: "grid", gap: "15px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px" }}>
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontWeight: "bold" }}>
                  Entry Fee (ETH)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.1"
                  value={newEntryFee}
                  onChange={(e) => setNewEntryFee(e.target.value)}
                  style={{
                    padding: "12px",
                    borderRadius: "5px",
                    border: "1px solid #ced4da",
                    width: "95%",
                    fontSize: "16px"
                  }}
                />
              </div>
              <div>
                <label style={{ display: "block", marginBottom: "5px", fontWeight: "bold" }}>
                  End Time
                </label>
                <input
                  type="datetime-local"
                  value={newEndTime}
                  onChange={(e) => setNewEndTime(e.target.value)}
                  style={{
                    padding: "12px",
                    borderRadius: "5px",
                    border: "1px solid #ced4da",
                    width: "95%",
                    fontSize: "16px"
                  }}
                />
              </div>
            </div>

            <button
              onClick={startNewRound}
              disabled={!contract || loading || !newEntryFee || !newEndTime}
              style={{
                padding: "15px",
                backgroundColor: loading || !newEntryFee || !newEndTime ? "#95a5a6" : "#007bff",
                color: "white",
                border: "none",
                borderRadius: "8px",
                cursor: loading || !newEntryFee || !newEndTime ? "not-allowed" : "pointer",
                fontSize: "16px",
                fontWeight: "bold",
                transition: "background-color 0.2s"
              }}
              onMouseOver={(e) => {
                if (!e.target.disabled) e.target.style.backgroundColor = "#0056b3";
              }}
              onMouseOut={(e) => {
                if (!e.target.disabled) e.target.style.backgroundColor = "#007bff";
              }}
            >
              {loading ? "⏳ Starting..." : "🔄 Start New Round"}
            </button>
          </div>
        </div>
      )}

      {/* Round History */}
      {roundHistory.length > 0 && (
        <div style={{
          backgroundColor: "#f8f9fa",
          padding: "20px",
          borderRadius: "8px",
          marginBottom: "20px",
          border: "1px solid #e9ecef"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
            <h3 style={{ margin: 0, color: "#495057" }}>📊 Round History</h3>
            <button
              onClick={() => setShowRoundHistory(!showRoundHistory)}
              style={{
                padding: "8px 15px",
                backgroundColor: showRoundHistory ? "#6c757d" : "#17a2b8",
                color: "white",
                border: "none",
                borderRadius: "5px",
                cursor: "pointer",
                fontSize: "14px"
              }}
            >
              {showRoundHistory ? "▲ Hide" : "▼ Show"} History
            </button>
          </div>

          {showRoundHistory && (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
                <thead>
                  <tr style={{ backgroundColor: "#17a2b8", color: "white" }}>
                    <th style={{ padding: "12px", textAlign: "left", border: "1px solid #dee2e6" }}>Round ID</th>
                    <th style={{ padding: "12px", textAlign: "left", border: "1px solid #dee2e6" }}>Winner</th>
                    <th style={{ padding: "12px", textAlign: "right", border: "1px solid #dee2e6" }}>Prize (ETH)</th>
                    <th style={{ padding: "12px", textAlign: "right", border: "1px solid #dee2e6" }}>Players</th>
                    <th style={{ padding: "12px", textAlign: "left", border: "1px solid #dee2e6" }}>End Time</th>
                  </tr>
                </thead>
                <tbody>
                  {roundHistory.map((round) => (
                    <tr key={round.roundId} style={{ backgroundColor: "white" }}>
                      <td style={{ padding: "12px", border: "1px solid #dee2e6", fontWeight: "bold" }}>
                        {round.roundId}
                      </td>
                      <td style={{ padding: "12px", border: "1px solid #dee2e6" }}>
                        {round.winner}
                      </td>
                      <td style={{ padding: "12px", border: "1px solid #dee2e6", textAlign: "right", fontWeight: "bold" }}>
                        {round.prize}
                      </td>
                      <td style={{ padding: "12px", border: "1px solid #dee2e6", textAlign: "right" }}>
                        {round.playerCount}
                      </td>
                      <td style={{ padding: "12px", border: "1px solid #dee2e6" }}>
                        {formatEndDate(round.endTime)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Event History */}
      <div style={{
        backgroundColor: "#f8f9fa",
        padding: "20px",
        borderRadius: "8px",
        marginBottom: "20px",
        border: "1px solid #e9ecef"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
          <h3 style={{ margin: 0, color: "#495057" }}>🔍 Event History</h3>
          <button
            onClick={() => setShowEventHistory(!showEventHistory)}
            style={{
              padding: "8px 15px",
              backgroundColor: showEventHistory ? "#6c757d" : "#17a2b8",
              color: "white",
              border: "none",
              borderRadius: "5px",
              cursor: "pointer",
              fontSize: "14px"
            }}
          >
            {showEventHistory ? "▲ Hide" : "▼ Show"} Events
          </button>
        </div>

        {showEventHistory && (
          <div>
            {/* Group events by round */}
            {(() => {
              // Get all unique rounds from both entries and winners
              const allRounds = [...new Set([
                ...eventHistory.playerContributions.map(e => e.round),
                ...eventHistory.winnerHistory.map(e => e.round)
              ])].sort((a, b) => b - a); // Sort descending (newest first)

              return allRounds.map(round => {
                const roundEntries = eventHistory.playerContributions.filter(e => e.round === round);
                const roundWinners = eventHistory.winnerHistory.filter(e => e.round === round);
                const roundWinner = roundWinners[0]; // There should be only one winner per round

                return (
                  <div key={round} style={{
                    marginBottom: '25px',
                    border: '2px solid #e9ecef',
                    borderRadius: '8px',
                    overflow: 'hidden'
                  }}>
                    {/* Round Header */}
                    <div style={{
                      backgroundColor: '#17a2b8',
                      color: 'white',
                      padding: '12px 15px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}>
                      <h4 style={{ margin: 0, fontSize: '16px' }}>🎯 Round {round}</h4>
                      {roundWinner && (
                        <div style={{ fontSize: '14px', fontWeight: 'bold' }}>
                          🏆 Winner: {roundWinner.winner} ({roundWinner.amount} ETH)
                        </div>
                      )}
                    </div>

                    {/* Round Content */}
                    <div style={{ padding: '15px', backgroundColor: 'white' }}>
                      {/* Player Entries for this round */}
                      <div style={{ marginBottom: '15px' }}>
                        <h5 style={{ color: '#155724', margin: '0 0 10px 0', fontSize: '14px' }}>
                          📥 Player Entries ({roundEntries.length})
                        </h5>
                        <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                          {roundEntries.length > 0 ? (
                            roundEntries.map((event, index) => (
                              <div key={index} style={{
                                padding: "8px",
                                backgroundColor: index % 2 === 0 ? '#f8f9fa' : 'white',
                                borderRadius: "4px",
                                marginBottom: "5px",
                                fontSize: "11px",
                                borderLeft: '3px solid #28a745'
                              }}>
                                <div><strong>Player:</strong> {event.player}</div>
                                <div><strong>Time:</strong> {event.timestamp.toLocaleString()}</div>
                                <div style={{ wordBreak: 'break-all' }}>
                                  <strong>Tx Hash:</strong> {event.transactionHash}
                                </div>
                              </div>
                            ))
                          ) : (
                            <p style={{ textAlign: 'center', color: '#6c757d', fontSize: '12px' }}>No entries in this round</p>
                          )}
                        </div>
                      </div>

                      {/* Winner for this round */}
                      {roundWinner && (
                        <div style={{
                          padding: '10px',
                          backgroundColor: '#fff3cd',
                          borderRadius: '5px',
                          border: '1px solid #ffeaa7'
                        }}>
                          <h5 style={{ color: '#856404', margin: '0 0 8px 0', fontSize: '14px' }}>🏆 Winner Selection</h5>
                          <div style={{ fontSize: '11px' }}>
                            <div><strong>Winner:</strong> {roundWinner.winner}</div>
                            <div><strong>Prize:</strong> {roundWinner.amount} ETH</div>
                            <div><strong>Time:</strong> {roundWinner.timestamp.toLocaleString()}</div>
                            <div style={{ wordBreak: 'break-all' }}>
                              <strong>Tx Hash:</strong> {roundWinner.transactionHash}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              });
            })()}

            {/* Summary */}
            <div style={{
              marginTop: '15px',
              padding: '10px',
              backgroundColor: '#d1ecf1',
              borderRadius: '5px',
              fontSize: '12px',
              color: '#0c5460'
            }}>
              ℹ️ <strong>Verifiable Records:</strong> All {eventHistory.playerContributions.length} entries and {eventHistory.winnerHistory.length} winners are permanently stored on the blockchain.
            </div>
          </div>
        )}
      </div>

      {/* Recent Transactions */}
      {recentTransactions.length > 0 && (
        <div style={{
          backgroundColor: "#f8f9fa",
          padding: "20px",
          borderRadius: "8px",
          marginBottom: "20px",
          border: "1px solid #e9ecef"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "15px" }}>
            <h3 style={{ margin: 0, color: "#495057" }}>🔗 Recent Transactions</h3>
            <button
              onClick={() => setShowTransactions(!showTransactions)}
              style={{
                padding: "8px 15px",
                backgroundColor: showTransactions ? "#6c757d" : "#17a2b8",
                color: "white",
                border: "none",
                borderRadius: "5px",
                cursor: "pointer",
                fontSize: "14px"
              }}
            >
              {showTransactions ? "▲ Hide" : "▼ Show"} Transactions
            </button>
          </div>

          {showTransactions && (
            <div style={{ display: "grid", gap: "10px" }}>
              {recentTransactions.map((tx, index) => (
                <div key={index} style={{
                  padding: "15px",
                  backgroundColor: "white",
                  borderRadius: "5px",
                  border: "1px solid #dee2e6",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center"
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: "bold", marginBottom: "5px" }}>{tx.type}</div>
                    <div style={{ fontSize: "12px", color: "#666", marginBottom: "5px" }}>
                      {tx.hash}
                    </div>
                    <div style={{ fontSize: "12px", color: "#888" }}>
                      {new Date(tx.timestamp).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Account Switcher */}
      <div style={{
        backgroundColor: "#f8f9fa",
        padding: "15px",
        borderRadius: "8px",
        border: "1px solid #e9ecef"
      }}>
        <label style={{ fontWeight: "bold" }}>
          Switch Account:{" "}
          <select
            value={account}
            onChange={handleSwitch}
            style={{
              padding: "8px",
              borderRadius: "5px",
              border: "1px solid #ced4da",
              marginLeft: "10px",
              fontSize: "14px"
            }}
          >
            {accounts.map((acc) => (
              <option key={acc} value={acc}>
                {acc}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

export default LotteryApp;
