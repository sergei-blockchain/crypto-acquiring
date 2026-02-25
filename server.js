import express from "express";
import { ethers } from "ethers";
import { v4 as uuidv4 } from "uuid";

// ================== CONFIG ==================

const PORT = 3000;

// ⚠️ Вставь свои данные
const RPC_URL = "https://mainnet.infura.io/v3/YOUR_KEY";
const PRIVATE_KEY = "YOUR_PRIVATE_KEY";
const USDT_CONTRACT = "0xdAC17F958D2ee523a2206206994597C13D831ec7"; // ERC20 USDT mainnet

// ============================================

const app = express();
app.use(express.json());

const provider = new ethers.JsonRpcProvider(RPC_URL);
const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

const usdtContract = new ethers.Contract(
  USDT_CONTRACT,
  [
    "event Transfer(address indexed from, address indexed to, uint amount)",
    "function decimals() view returns (uint8)"
  ],
  provider
);

// In-memory orders
const orders = new Map();

// ================== STATUS HELPER ==================

function updateOrderStatus(orderId, newStatus) {
  const order = orders.get(orderId);
  if (!order) return;

  order.status = newStatus;
  order.updatedAt = Date.now();

  console.log(`Order ${orderId} → ${newStatus}`);
}

// ================== MOCK EL DORADO ==================

async function getUsdtArsRate() {
  // 🔥 API El Dorado
  return 1000; 
}

async function sellUsdtAndPayout(amountUSDT, cbu) {
  console.log(`Selling ${amountUSDT} USDT and sending ARS to ${cbu}`);
  await new Promise(r => setTimeout(r, 3000)); // имитация
  return true;
}

// ================== ROUTES ==================

app.post("/checkout", async (req, res) => {
  const { amountARS, restaurantCBU } = req.body;

  const rate = await getUsdtArsRate();
  const amountUSDT = amountARS / rate;

  const orderId = uuidv4();

  const order = {
    id: orderId,
    amountARS,
    amountUSDT,
    rate,
    address: wallet.address,
    restaurantCBU,
    status: "CREATED",
    createdAt: Date.now()
  };

  orders.set(orderId, order);

  res.json(order);
});

app.get("/order/:id", (req, res) => {
  const order = orders.get(req.params.id);
  if (!order) return res.status(404).json({ error: "Not found" });
  res.json(order);
});

// ================== LISTEN BLOCKCHAIN ==================

usdtContract.on("Transfer", async (from, to, amount) => {
  const normalizedTo = to.toLowerCase();

  for (const [orderId, order] of orders.entries()) {

    if (
      order.address.toLowerCase() === normalizedTo &&
      order.status === "CREATED"
    ) {
      updateOrderStatus(orderId, "PAYMENT_SENT");

      setTimeout(async () => {
        updateOrderStatus(orderId, "CONFIRMED");

        try {
          updateOrderStatus(orderId, "CONVERTING");

          await sellUsdtAndPayout(order.amountUSDT, order.restaurantCBU);

          updateOrderStatus(orderId, "CONVERTED");
          updateOrderStatus(orderId, "PAYOUT_SENT");
          updateOrderStatus(orderId, "COMPLETED");

        } catch (err) {
          console.error(err);
          updateOrderStatus(orderId, "FAILED");
        }

      }, 15000);
    }
  }
});

// ================== START SERVER ==================

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Payment address: ${wallet.address}`);
});