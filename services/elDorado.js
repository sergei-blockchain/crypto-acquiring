import axios from "axios";

const EL_DORADO_API = "https://api.eldorado.io/v1";
const API_KEY = process.env.EL_DORADO_KEY;

export async function getUsdtArsRate() {
  const res = await axios.get(`${EL_DORADO_API}/rate`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
    params: {
      from: "USDT",
      to: "ARS"
    }
  });

  return res.data.rate;
}

export async function sellUsdtAndPayout(amountUSDT, cbu) {
  const res = await axios.post(
    `${EL_DORADO_API}/sell`,
    {
      amount: amountUSDT,
      payout_method: "bank_transfer",
      bank_account: cbu,
      currency: "ARS"
    },
    {
      headers: { Authorization: `Bearer ${API_KEY}` }
    }
  );

  return res.data;
}