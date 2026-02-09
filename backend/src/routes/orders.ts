import { Router, Response } from 'express';
import db from '../database';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import { Blockchain } from '../blockchain/Blockchain';

let blockchain: Blockchain;

export function setBlockchain(bc: Blockchain): void {
  blockchain = bc;
}

const router = Router();

router.post('/', authMiddleware, (req: AuthRequest, res: Response) => {
  const { productId, quantity } = req.body;
  const qty = quantity || 1;

  const product = db.prepare(
    'SELECT * FROM products WHERE id = ? AND active = 1'
  ).get(productId) as any;

  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }

  if (product.seller_id === req.user!.userId) {
    res.status(400).json({ error: 'Cannot buy your own product' });
    return;
  }

  if (product.stock < qty) {
    res.status(400).json({ error: 'Insufficient stock' });
    return;
  }

  const totalPrice = product.price * qty;
  const shippingCost = product.shipping_cost;
  const totalCost = totalPrice + shippingCost;

  // Check buyer balance
  const buyerWallet = db.prepare('SELECT balance FROM wallets WHERE user_id = ?').get(req.user!.userId) as any;
  if (!buyerWallet || buyerWallet.balance < totalCost) {
    res.status(400).json({ error: 'Insufficient MPC balance', required: totalCost, available: buyerWallet?.balance || 0 });
    return;
  }

  // Create blockchain transaction
  const tx = blockchain.createTransaction(
    req.user!.walletAddress,
    db.prepare('SELECT wallet_address FROM users WHERE id = ?').get(product.seller_id) as any
      ? (db.prepare('SELECT wallet_address FROM users WHERE id = ?').get(product.seller_id) as any).wallet_address
      : 'unknown',
    totalCost,
    'purchase',
    { productId, quantity: qty, shippingCost },
  );

  // Deduct from buyer
  db.prepare('UPDATE wallets SET balance = balance - ? WHERE user_id = ?')
    .run(totalCost, req.user!.userId);

  // Credit seller (minus transaction fee)
  const fee = totalCost * 0.02;
  db.prepare('UPDATE wallets SET balance = balance + ? WHERE user_id = ?')
    .run(totalCost - fee, product.seller_id);

  // Reduce stock
  db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(qty, productId);

  // Create order record
  const order = db.prepare(
    'INSERT INTO orders (buyer_id, seller_id, product_id, quantity, total_price, shipping_cost, status, tx_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(req.user!.userId, product.seller_id, productId, qty, totalPrice, shippingCost, 'confirmed', tx.id);

  // Process block
  blockchain.processBlock();

  // Persist block
  const latest = blockchain.getLatestBlock();
  const existing = db.prepare('SELECT id FROM blocks WHERE hash = ?').get(latest.hash);
  if (!existing) {
    db.prepare(
      'INSERT INTO blocks (block_index, hash, previous_hash, validator, timestamp, transactions) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(latest.index, latest.hash, latest.previousHash, latest.validator, latest.timestamp, JSON.stringify(latest.transactions));
  }

  res.status(201).json({
    orderId: order.lastInsertRowid,
    transactionId: tx.id,
    totalCost,
    fee,
    message: 'Order placed successfully',
  });
});

router.get('/my-orders', authMiddleware, (req: AuthRequest, res: Response) => {
  const orders = db.prepare(
    `SELECT o.*, p.title as product_title,
      (SELECT url FROM product_media WHERE product_id = p.id ORDER BY sort_order LIMIT 1) as product_thumbnail,
      u.username as seller_name
     FROM orders o
     JOIN products p ON p.id = o.product_id
     JOIN users u ON u.id = o.seller_id
     WHERE o.buyer_id = ?
     ORDER BY o.created_at DESC`
  ).all(req.user!.userId);

  res.json(orders);
});

router.get('/my-sales', authMiddleware, (req: AuthRequest, res: Response) => {
  const sales = db.prepare(
    `SELECT o.*, p.title as product_title, u.username as buyer_name
     FROM orders o
     JOIN products p ON p.id = o.product_id
     JOIN users u ON u.id = o.buyer_id
     WHERE o.seller_id = ?
     ORDER BY o.created_at DESC`
  ).all(req.user!.userId);

  res.json(sales);
});

router.put('/:id/status', authMiddleware, (req: AuthRequest, res: Response) => {
  const { status } = req.body;
  const validStatuses = ['confirmed', 'shipped', 'delivered', 'cancelled'];
  if (!validStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as any;
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  if (order.seller_id !== req.user!.userId && order.buyer_id !== req.user!.userId) {
    res.status(403).json({ error: 'Not authorized' });
    return;
  }

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json({ message: 'Order status updated' });
});

export default router;
