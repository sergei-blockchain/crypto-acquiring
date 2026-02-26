import express from "express";
import { ethers } from "ethers";
import { v4 as uuidv4 } from "uuid";

// ================= CONFIG =================

const PORT = 3000;
const RPC_URL = "https://mainnet.infura.io/v3/YOUR_KEY";
const MNEMONIC = "YOUR TWELVE WORD MNEMONIC HERE";
const USDT_CONTRACT = "0xdAC17F958D2ee523a2206206994597C13D831ec7";

const CONFIRMATIONS_REQUIRED = 2;

// ==========================================

const app = express();
app.use(express.json());

const provider = new ethers.JsonRpcProvider(RPC_URL);

// ===== HD ROOT WALLET =====

const hdNode = ethers.HDNodeWallet.fromPhrase(MNEMONIC);

// in-memory storage
const orders = new Map();

// ===== STATUS HELPER =====

function updateOrderStatus(orderId, newStatus) {
  const order = orders.get(orderId);
  if (!order) return;

  order.status = newStatus;
  order.updatedAt = Date.now();

  console.log(`Order ${orderId} → ${newStatus}`);
}

// ===== DERIVE ADDRESS FOR ORDER =====

function deriveWallet(index) {
  const path = `m/44'/60'/0'/0/${index}`;
  return hdNode.derivePath(path).connect(provider);
}

// ===== MOCK RATE & PAYOUT =====

async function getUsdtArsRate() {
  return 1000; // mock rate
}

async function sellUsdtAndPayout(amountUSDT, cbu) {
  console.log(`Selling ${amountUSDT} USDT and sending ARS to ${cbu}`);
  await new Promise(r => setTimeout(r, 3000));
  return true;
}

// ===== USDT CONTRACT =====

const usdtContract = new ethers.Contract(
  USDT_CONTRACT,
  [
    "event Transfer(address indexed from, address indexed to, uint amount)"
  ],
  provider
);

// ===== CHECKOUT =====

app.post("/checkout", async (req, res) => {
  const { amountARS, restaurantCBU } = req.body;

  const rate = await getUsdtArsRate();
  const amountUSDT = amountARS / rate;

  const orderId = uuidv4();
  const index = orders.size; // простой счётчик

  const derivedWallet = deriveWallet(index);

  const order = {
    id: orderId,
    index,
    address: derivedWallet.address,
    amountARS,
    amountUSDT,
    rate,
    restaurantCBU,
    status: "CREATED",
    createdAt: Date.now()
  };

  orders.set(orderId, order);

  res.json(order);
});

// ===== ORDER STATUS =====

app.get("/order/:id", (req, res) => {
  const order = orders.get(req.params.id);
  if (!order) return res.status(404).json({ error: "Not found" });
  res.json(order);
});

// ===== LISTEN PAYMENTS =====

usdtContract.on("Transfer", async (from, to, amount, event) => {
  const normalizedTo = to.toLowerCase();

  for (const [orderId, order] of orders.entries()) {

    if (
      order.address.toLowerCase() === normalizedTo &&
      order.status === "CREATED"
    ) {
      updateOrderStatus(orderId, "PAYMENT_SENT");

      const tx = await provider.getTransaction(event.log.transactionHash);

      const receipt = await tx.wait(CONFIRMATIONS_REQUIRED);

      if (receipt.confirmations >= CONFIRMATIONS_REQUIRED) {

        updateOrderStatus(orderId, "CONFIRMED");

        try {
          updateOrderStatus(orderId, "CONVERTING");

          await sellUsdtAndPayout(order.amountUSDT, order.restaurantCBU);

          updateOrderStatus(orderId, "COMPLETED");

        } catch (err) {
          console.error(err);
          updateOrderStatus(orderId, "FAILED");
        }
      }
    }
  }
});

// ===== START =====

app.listen(PORT, () => {
  console.log(`Server running on ${PORT}`);
});