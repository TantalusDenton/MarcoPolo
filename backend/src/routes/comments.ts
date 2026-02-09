import { Router, Response } from 'express';
import db from '../database';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/product/:productId', (req, res: Response) => {
  const comments = db.prepare(
    `SELECT c.*, u.username, u.avatar_url
     FROM comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.product_id = ?
     ORDER BY c.created_at DESC`
  ).all(req.params.productId);

  res.json(comments);
});

router.post('/product/:productId', authMiddleware, (req: AuthRequest, res: Response) => {
  const { text } = req.body;
  if (!text || text.trim().length === 0) {
    res.status(400).json({ error: 'Comment text is required' });
    return;
  }

  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.productId);
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }

  const result = db.prepare(
    'INSERT INTO comments (product_id, user_id, text) VALUES (?, ?, ?)'
  ).run(req.params.productId, req.user!.userId, text.trim());

  res.status(201).json({
    id: result.lastInsertRowid,
    text: text.trim(),
    username: req.user!.username,
    created_at: Math.floor(Date.now() / 1000),
  });
});

router.delete('/:id', authMiddleware, (req: AuthRequest, res: Response) => {
  const comment = db.prepare('SELECT * FROM comments WHERE id = ?').get(req.params.id) as any;
  if (!comment) {
    res.status(404).json({ error: 'Comment not found' });
    return;
  }
  if (comment.user_id !== req.user!.userId) {
    res.status(403).json({ error: 'Not your comment' });
    return;
  }

  db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
  res.json({ message: 'Comment deleted' });
});

export default router;
