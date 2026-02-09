import express from 'express';
import cors from 'cors';
import path from 'path';
import { initializeDatabase } from './database';
import db from './database';
import { Blockchain } from './blockchain/Blockchain';

import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import productRoutes from './routes/products';
import commentRoutes from './routes/comments';
import ratingRoutes from './routes/ratings';
import walletRoutes, { setBlockchain as setWalletBlockchain } from './routes/wallet';
import searchRoutes from './routes/search';
import orderRoutes, { setBlockchain as setOrderBlockchain } from './routes/orders';

const app = express();
const PORT = process.env.PORT || 4000;

// Initialize blockchain
const blockchain = new Blockchain();

// Load stakers from DB into blockchain PoS
function loadBlockchainState(): void {
  const stakers = db.prepare('SELECT wallet_address, stake_amount FROM stakers').all() as any[];
  blockchain.pos.loadStakers(
    stakers.map((s) => ({ address: s.wallet_address, stake: s.stake_amount }))
  );

  // Calculate circulating supply from wallets
  const supplyResult = db.prepare('SELECT SUM(balance) + SUM(staked_amount) as total FROM wallets').get() as any;
  if (supplyResult?.total) {
    blockchain.setCirculatingSupply(supplyResult.total);
  }
}

// Inject blockchain into route modules
setWalletBlockchain(blockchain);
setOrderBlockchain(blockchain);

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/orders', orderRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    blockchain: {
      blocks: blockchain.chain.length,
      coinPrice: blockchain.getCoinPrice(),
      circulatingSupply: blockchain.getCirculatingSupply(),
    },
  });
});

// Initialize and start
async function start() {
  await initializeDatabase();
  loadBlockchainState();

  app.listen(PORT, () => {
    console.log(`MarcoPolo server running on port ${PORT}`);
    console.log(`Blockchain initialized with ${blockchain.chain.length} blocks`);
    console.log(`MPC coin price: $${blockchain.getCoinPrice().toFixed(4)}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

export default app;
