import { Router, Response } from 'express';
import db from '../database';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { Blockchain } from '../blockchain/Blockchain';

let blockchain: Blockchain;

export function setBlockchain(bc: Blockchain): void {
  blockchain = bc;
}

const router = Router();

router.get('/balance', authMiddleware, (req: AuthRequest, res: Response) => {
  const wallet = db.prepare(
    'SELECT balance, staked_amount FROM wallets WHERE user_id = ?'
  ).get(req.user!.userId) as any;

  if (!wallet) {
    res.status(404).json({ error: 'Wallet not found' });
    return;
  }

  res.json({
    balance: wallet.balance,
    stakedAmount: wallet.staked_amount,
    coinPrice: blockchain.getCoinPrice(),
    circulatingSupply: blockchain.getCirculatingSupply(),
    maxSupply: blockchain.getMaxSupply(),
  });
});

router.post('/buy', authMiddleware, (req: AuthRequest, res: Response) => {
  const { usdAmount } = req.body;
  if (!usdAmount || usdAmount <= 0) {
    res.status(400).json({ error: 'Invalid amount' });
    return;
  }

  const tx = blockchain.buyCoin(req.user!.walletAddress, usdAmount);
  if (!tx) {
    res.status(400).json({ error: 'Cannot buy coins - supply limit reached' });
    return;
  }

  // Update wallet balance
  db.prepare('UPDATE wallets SET balance = balance + ? WHERE user_id = ?')
    .run(tx.amount, req.user!.userId);

  // Process block
  blockchain.processBlock();
  persistBlock(blockchain);

  const wallet = db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(req.user!.userId) as any;

  res.json({
    transaction: tx,
    newBalance: wallet.balance,
    coinPrice: blockchain.getCoinPrice(),
  });
});

router.post('/sell', authMiddleware, (req: AuthRequest, res: Response) => {
  const { coinAmount } = req.body;
  if (!coinAmount || coinAmount <= 0) {
    res.status(400).json({ error: 'Invalid amount' });
    return;
  }

  const wallet = db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(req.user!.userId) as any;
  if (!wallet || wallet.balance < coinAmount) {
    res.status(400).json({ error: 'Insufficient balance' });
    return;
  }

  const tx = blockchain.sellCoin(req.user!.walletAddress, coinAmount);
  if (!tx) {
    res.status(400).json({ error: 'Sale failed' });
    return;
  }

  db.prepare('UPDATE wallets SET balance = balance - ? WHERE user_id = ?')
    .run(coinAmount, req.user!.userId);

  blockchain.processBlock();
  persistBlock(blockchain);

  const updatedWallet = db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(req.user!.userId) as any;

  res.json({
    transaction: tx,
    newBalance: updatedWallet.balance,
    usdReceived: (tx.data as any)?.usdReceived || 0,
    coinPrice: blockchain.getCoinPrice(),
  });
});

router.post('/stake', authMiddleware, (req: AuthRequest, res: Response) => {
  const { amount } = req.body;
  if (!amount || amount <= 0) {
    res.status(400).json({ error: 'Invalid stake amount' });
    return;
  }

  const wallet = db.prepare('SELECT balance, staked_amount FROM wallets WHERE user_id = ?').get(req.user!.userId) as any;
  if (!wallet || wallet.balance < amount) {
    res.status(400).json({ error: 'Insufficient balance for staking' });
    return;
  }

  const success = blockchain.pos.addStake(req.user!.walletAddress, amount);
  if (!success) {
    res.status(400).json({ error: 'Minimum stake is 10 MPC' });
    return;
  }

  db.prepare('UPDATE wallets SET balance = balance - ?, staked_amount = staked_amount + ? WHERE user_id = ?')
    .run(amount, amount, req.user!.userId);

  // Persist staker info
  const existing = db.prepare('SELECT id FROM stakers WHERE wallet_address = ?').get(req.user!.walletAddress);
  if (existing) {
    db.prepare('UPDATE stakers SET stake_amount = stake_amount + ? WHERE wallet_address = ?')
      .run(amount, req.user!.walletAddress);
  } else {
    db.prepare('INSERT INTO stakers (wallet_address, stake_amount) VALUES (?, ?)')
      .run(req.user!.walletAddress, amount);
  }

  blockchain.createTransaction(req.user!.walletAddress, 'STAKE_POOL', amount, 'stake');
  blockchain.processBlock();
  persistBlock(blockchain);

  const updatedWallet = db.prepare('SELECT balance, staked_amount FROM wallets WHERE user_id = ?').get(req.user!.userId) as any;

  res.json({
    message: 'Staked successfully',
    balance: updatedWallet.balance,
    stakedAmount: updatedWallet.staked_amount,
  });
});

router.post('/unstake', authMiddleware, (req: AuthRequest, res: Response) => {
  const { amount } = req.body;
  if (!amount || amount <= 0) {
    res.status(400).json({ error: 'Invalid unstake amount' });
    return;
  }

  const wallet = db.prepare('SELECT staked_amount FROM wallets WHERE user_id = ?').get(req.user!.userId) as any;
  if (!wallet || wallet.staked_amount < amount) {
    res.status(400).json({ error: 'Insufficient staked amount' });
    return;
  }

  const success = blockchain.pos.removeStake(req.user!.walletAddress, amount);
  if (!success) {
    res.status(400).json({ error: 'Unstake failed' });
    return;
  }

  db.prepare('UPDATE wallets SET balance = balance + ?, staked_amount = staked_amount - ? WHERE user_id = ?')
    .run(amount, amount, req.user!.userId);

  const staker = db.prepare('SELECT stake_amount FROM stakers WHERE wallet_address = ?').get(req.user!.walletAddress) as any;
  if (staker) {
    const newStake = staker.stake_amount - amount;
    if (newStake <= 0) {
      db.prepare('DELETE FROM stakers WHERE wallet_address = ?').run(req.user!.walletAddress);
    } else {
      db.prepare('UPDATE stakers SET stake_amount = ? WHERE wallet_address = ?').run(newStake, req.user!.walletAddress);
    }
  }

  blockchain.createTransaction('STAKE_POOL', req.user!.walletAddress, amount, 'unstake');
  blockchain.processBlock();
  persistBlock(blockchain);

  const updatedWallet = db.prepare('SELECT balance, staked_amount FROM wallets WHERE user_id = ?').get(req.user!.userId) as any;

  res.json({
    message: 'Unstaked successfully',
    balance: updatedWallet.balance,
    stakedAmount: updatedWallet.staked_amount,
  });
});

router.get('/transactions', authMiddleware, (req: AuthRequest, res: Response) => {
  const history = blockchain.getTransactionHistory(req.user!.walletAddress);
  res.json(history);
});

router.get('/stakers', (_req, res: Response) => {
  const stakers = db.prepare('SELECT wallet_address, stake_amount FROM stakers ORDER BY stake_amount DESC').all();
  res.json({
    stakers,
    totalStaked: blockchain.pos.getTotalStaked(),
  });
});

router.get('/coin-info', (_req, res: Response) => {
  res.json({
    price: blockchain.getCoinPrice(),
    circulatingSupply: blockchain.getCirculatingSupply(),
    maxSupply: blockchain.getMaxSupply(),
    totalStaked: blockchain.pos.getTotalStaked(),
    blockHeight: blockchain.chain.length,
  });
});

function persistBlock(bc: Blockchain): void {
  const latest = bc.getLatestBlock();
  const existing = db.prepare('SELECT id FROM blocks WHERE hash = ?').get(latest.hash);
  if (!existing) {
    db.prepare(
      'INSERT INTO blocks (block_index, hash, previous_hash, validator, timestamp, transactions) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(
      latest.index,
      latest.hash,
      latest.previousHash,
      latest.validator,
      latest.timestamp,
      JSON.stringify(latest.transactions),
    );
  }
}

export default router;
