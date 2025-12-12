# Decentralized Lottery System – Blockchain-Based Transparent Lottery Application

## Project Overview

The Decentralized Lottery System is a blockchain-powered lottery application built on the Ethereum network.  
The system ensures fairness, transparency, and trustlessness by replacing centralized lottery control with a smart contract that autonomously manages entries, funds, winner selection, and round history.

Participants enter the lottery by paying an entry fee in ETH. The winner is selected using blockchain-derived pseudo-randomness, and the prize is automatically transferred to the winner’s wallet by the smart contract.

The application includes a modern React frontend, real-time updates, on-chain round history, and complete transparency of all transactions.

## Key Features

- **Fair & Trustless Lottery**  
  The smart contract governs the entire lottery—no manual interference, no centralized authority.

- **On-Chain Transparency**  
  All entries, winners, and prize amounts are stored on the Ethereum blockchain and visible to everyone.

- **Automatic Winner Selection**  
  When the round ends, the contract automatically selects a random winner and transfers the entire balance to them.

- **Real-Time UI Updates**  
  Frontend detects:  
  – Round end  
  – Time remaining  
  – Players entered  
  – Winner announcement  
  – Your win status

- **Round History System**  
  Stores details of every past round:  
  – Round ID  
  – Winner  
  – Prize amount  
  – Total players  
  – Round end time

- **Secure Wallet Authentication**  
  Integrates MetaMask for:  
  – Connecting user accounts  
  – Signing and sending transactions

- **Manager Controls**  
  Only the manager can:  
  – Start a new lottery round  
  – Set entry fee  
  – Set end time

- **Responsive & Modern UI**  
  A clean, user-friendly interface built with React.js and Web3.

## Primary Use Cases

- Fair and transparent fundraising events
- Community-based prize pools
- Blockchain-based gaming or raffle systems
- Demonstrating decentralized applications (DApps)

## Technologies Used

### Smart Contract
- **Solidity** – Core lottery logic
- **Ethereum Blockchain** – Decentralized execution
- **Hardhat** – Deployment, compilation, testing

### Frontend
- **React.js** – UI and state management
- **Web3.js / Ethers.js** – Interact with the smart contract
- **MetaMask** – Wallet integration

### Testing & Deployment
- **Hardhat Network (local)**
- **MetaMask injected provider**
- **Node.js** for development environment

## How to Use This Source Code

### Prerequisites
Before running the project, install:
- Node.js (v18+ recommended)
- MetaMask browser extension

### 1. Clone the Repository
```bash
git clone https://github.com/SumithShetty1/decentralized-lottery.git
```

## 2. Open the Project in VS Code
1. Launch VS Code
2. Go to: `File` → `Open Folder`
3. Select the cloned project folder

## 3. Smart Contract Setup (Backend – Hardhat)

1. **Open Terminal**:
   - Use the shortcut `Ctrl+Shift+` ` (backtick) to open the integrated terminal
   - Or go to `Terminal` → `New Terminal` in the menu

2. **Navigate to backend directory**:
```bash
   cd backend
```

3. **Install dependencies**:
```bash
   npm install
```

4. **Compile the contract**:
```bash
   npx hardhat compile
```

5. **Deploy the contract locally**:
```bash
   npx hardhat node
```

6. **In a new terminal, deploy the contract**:
```bash
   npx hardhat run scripts/deploy.js --network localhost
```

   This generates and saves:
   - Contract address
   - ABI file

## 4. Frontend Setup (React + Web3)

1. **Navigate to frontend directory**:
```bash
   cd frontend
```

2. **Install dependencies and run**:
```bash
   npm install
   npm run dev
```

3. **Access Frontend**:
   Open your browser and visit: http://localhost:5173

## 5. Environment Configuration

### Frontend
Create `.env` in `/frontend`:
```env
VITE_CONTRACT_ADDRESS=<your_deployed_contract_address>
```

## Access the Application
- **Frontend App**: http://localhost:5173

## Disclaimer
This project is created for educational and demonstration purposes.