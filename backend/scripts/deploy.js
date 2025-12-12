const hre = require("hardhat");
const fs = require("fs");

async function main() {
  const Lottery = await hre.ethers.getContractFactory("Lottery");

  const lottery = await Lottery.deploy();

  await lottery.waitForDeployment();

  const contractAddress = await lottery.getAddress();
  console.log("Lottery contract deployed to:", contractAddress);

  fs.writeFileSync(
    "./contract-address.json",
    JSON.stringify({ Lottery: contractAddress }, null, 2)
  );

  console.log("Contract address saved to contract-address.json");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
