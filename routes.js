import express from "express";
import { getUsdtArsRate, sellUsdtAndPayout } from "./services/elDorado.js";
import { getPaymentAddress } from "./services/wallets.js";

const router = express.Router();

router.post("/checkout", async (req, res) => {
  const { amountARS, restaurantCBU } = req.body;

  const rate = await getUsdtArsRate();
  const amountUSDT = amountARS / rate;

  const address = getPaymentAddress();

  res.json({
    rate,
    amountUSDT,
    paymentAddress: address
  });
});

export default router;