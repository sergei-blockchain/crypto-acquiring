const usdtContract = new ethers.Contract(
    process.env.USDT_CONTRACT,
    [
      "event Transfer(address indexed from, address indexed to, uint amount)"
    ],
    provider
  );
  
  usdtContract.on("Transfer", async (from, to, amount) => {
    if (to.toLowerCase() === wallet.address.toLowerCase()) {
      console.log("Payment received:", amount.toString());
  
      // sellUsdtAndPayout(...)
    }
  });