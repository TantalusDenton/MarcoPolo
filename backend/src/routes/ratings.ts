import { Router, Response } from 'express';
import db from '../database';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/product/:productId', (req, res: Response) => {
  const stats = db.prepare(
    `SELECT
      AVG(score) as avg_rating,
      COUNT(*) as total_ratings,
      SUM(CASE WHEN score = 5 THEN 1 ELSE 0 END) as five_star,
      SUM(CASE WHEN score = 4 THEN 1 ELSE 0 END) as four_star,
      SUM(CASE WHEN score = 3 THEN 1 ELSE 0 END) as three_star,
      SUM(CASE WHEN score = 2 THEN 1 ELSE 0 END) as two_star,
      SUM(CASE WHEN score = 1 THEN 1 ELSE 0 END) as one_star
     FROM ratings WHERE product_id = ?`
  ).get(req.params.productId);

  res.json(stats);
});

router.post('/product/:productId', authMiddleware, (req: AuthRequest, res: Response) => {
  const { score } = req.body;
  if (!score || score < 1 || score > 5) {
    res.status(400).json({ error: 'Score must be between 1 and 5' });
    return;
  }

  const product = db.prepare('SELECT id, seller_id FROM products WHERE id = ?').get(req.params.productId) as any;
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }

  if (product.seller_id === req.user!.userId) {
    res.status(403).json({ error: 'Cannot rate your own product' });
    return;
  }

  const existing = db.prepare(
    'SELECT id FROM ratings WHERE product_id = ? AND user_id = ?'
  ).get(req.params.productId, req.user!.userId);

  if (existing) {
    db.prepare('UPDATE ratings SET score = ? WHERE product_id = ? AND user_id = ?')
      .run(score, req.params.productId, req.user!.userId);
    res.json({ message: 'Rating updated' });
  } else {
    db.prepare('INSERT INTO ratings (product_id, user_id, score) VALUES (?, ?, ?)')
      .run(req.params.productId, req.user!.userId, score);
    res.status(201).json({ message: 'Rating added' });
  }
});

router.get('/product/:productId/user', authMiddleware, (req: AuthRequest, res: Response) => {
  const rating = db.prepare(
    'SELECT score FROM ratings WHERE product_id = ? AND user_id = ?'
  ).get(req.params.productId, req.user!.userId) as any;

  res.json({ score: rating?.score || 0 });
});

export default router;
