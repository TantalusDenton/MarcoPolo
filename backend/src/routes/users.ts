import { Router, Response } from 'express';
import db from '../database';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/:id', (req, res: Response) => {
  const user = db.prepare(
    `SELECT u.id, u.username, u.role, u.wallet_address, u.avatar_url, u.bio, u.created_at
     FROM users u WHERE u.id = ?`
  ).get(req.params.id) as any;

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const productCount = db.prepare(
    'SELECT COUNT(*) as count FROM products WHERE seller_id = ? AND active = 1'
  ).get(user.id) as any;

  res.json({
    id: user.id,
    username: user.username,
    role: user.role,
    walletAddress: user.wallet_address,
    avatarUrl: user.avatar_url,
    bio: user.bio,
    createdAt: user.created_at,
    productCount: productCount.count,
  });
});

router.put('/profile', authMiddleware, (req: AuthRequest, res: Response) => {
  const { bio, avatarUrl } = req.body;
  const userId = req.user!.userId;

  db.prepare('UPDATE users SET bio = ?, avatar_url = ? WHERE id = ?').run(
    bio || null,
    avatarUrl || null,
    userId,
  );

  res.json({ message: 'Profile updated' });
});

router.get('/:id/products', (req, res: Response) => {
  const products = db.prepare(
    `SELECT p.*,
      (SELECT AVG(score) FROM ratings WHERE product_id = p.id) as avg_rating,
      (SELECT COUNT(*) FROM ratings WHERE product_id = p.id) as rating_count,
      (SELECT url FROM product_media WHERE product_id = p.id ORDER BY sort_order LIMIT 1) as thumbnail
     FROM products p
     WHERE p.seller_id = ? AND p.active = 1
     ORDER BY p.created_at DESC`
  ).all(req.params.id);

  res.json(products);
});

router.get('/:id/orders', authMiddleware, (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const targetId = parseInt(req.params.id as string);

  if (userId !== targetId) {
    res.status(403).json({ error: 'Cannot view other users orders' });
    return;
  }

  const orders = db.prepare(
    `SELECT o.*, p.title as product_title, u.username as seller_name
     FROM orders o
     JOIN products p ON p.id = o.product_id
     JOIN users u ON u.id = o.seller_id
     WHERE o.buyer_id = ?
     ORDER BY o.created_at DESC`
  ).all(userId);

  res.json(orders);
});

export default router;
