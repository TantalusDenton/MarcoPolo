import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import db from '../database';
import { authMiddleware, AuthRequest, optionalAuth } from '../middleware/auth';

const router = Router();

const storage = multer.diskStorage({
  destination: path.join(__dirname, '..', '..', 'uploads'),
  filename: (_req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e9) + path.extname(file.originalname);
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp|mp4|webm/;
    const ext = allowed.test(path.extname(file.originalname).toLowerCase());
    const mime = allowed.test(file.mimetype);
    cb(null, ext && mime);
  },
});

router.get('/', optionalAuth, (req, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
  const offset = (page - 1) * limit;
  const category = req.query.category as string;

  let query = `
    SELECT p.*,
      u.username as seller_name,
      (SELECT AVG(score) FROM ratings WHERE product_id = p.id) as avg_rating,
      (SELECT COUNT(*) FROM ratings WHERE product_id = p.id) as rating_count,
      (SELECT url FROM product_media WHERE product_id = p.id ORDER BY sort_order LIMIT 1) as thumbnail
    FROM products p
    JOIN users u ON u.id = p.seller_id
    WHERE p.active = 1
  `;
  const params: any[] = [];

  if (category) {
    query += ' AND p.category = ?';
    params.push(category);
  }

  const countQuery = query.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) as total FROM');
  const total = (db.prepare(countQuery).get(...params) as any).total;

  query += ' ORDER BY p.created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const products = db.prepare(query).all(...params);

  res.json({
    products,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

router.get('/:id', optionalAuth, (req, res: Response) => {
  const product = db.prepare(
    `SELECT p.*,
      u.username as seller_name, u.id as seller_user_id,
      (SELECT AVG(score) FROM ratings WHERE product_id = p.id) as avg_rating,
      (SELECT COUNT(*) FROM ratings WHERE product_id = p.id) as rating_count
     FROM products p
     JOIN users u ON u.id = p.seller_id
     WHERE p.id = ?`
  ).get(req.params.id) as any;

  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }

  const media = db.prepare(
    'SELECT * FROM product_media WHERE product_id = ? ORDER BY sort_order'
  ).all(product.id);

  res.json({ ...product, media });
});

router.post('/', authMiddleware, (req: AuthRequest, res: Response) => {
  const user = req.user!;
  if (user.role !== 'seller' && user.role !== 'both') {
    res.status(403).json({ error: 'Only sellers can create products' });
    return;
  }

  const { title, description, price, shippingCost, category, stock } = req.body;

  if (!title || !description || price == null) {
    res.status(400).json({ error: 'Title, description, and price are required' });
    return;
  }

  const result = db.prepare(
    'INSERT INTO products (seller_id, title, description, price, shipping_cost, category, stock) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(user.userId, title, description, price, shippingCost || 0, category || 'general', stock || 0);

  res.status(201).json({ id: result.lastInsertRowid, message: 'Product created' });
});

router.put('/:id', authMiddleware, (req: AuthRequest, res: Response) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as any;
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  if (product.seller_id !== req.user!.userId) {
    res.status(403).json({ error: 'Not your product' });
    return;
  }

  const { title, description, price, shippingCost, category, stock, active } = req.body;

  db.prepare(
    `UPDATE products SET
      title = COALESCE(?, title),
      description = COALESCE(?, description),
      price = COALESCE(?, price),
      shipping_cost = COALESCE(?, shipping_cost),
      category = COALESCE(?, category),
      stock = COALESCE(?, stock),
      active = COALESCE(?, active)
     WHERE id = ?`
  ).run(title, description, price, shippingCost, category, stock, active, req.params.id);

  res.json({ message: 'Product updated' });
});

router.delete('/:id', authMiddleware, (req: AuthRequest, res: Response) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as any;
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  if (product.seller_id !== req.user!.userId) {
    res.status(403).json({ error: 'Not your product' });
    return;
  }

  db.prepare('UPDATE products SET active = 0 WHERE id = ?').run(req.params.id);
  res.json({ message: 'Product deleted' });
});

router.post('/:id/media', authMiddleware, upload.array('media', 10), (req: AuthRequest, res: Response) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as any;
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  if (product.seller_id !== req.user!.userId) {
    res.status(403).json({ error: 'Not your product' });
    return;
  }

  const files = req.files as Express.Multer.File[];
  if (!files || files.length === 0) {
    res.status(400).json({ error: 'No files uploaded' });
    return;
  }

  const maxOrder = (db.prepare(
    'SELECT MAX(sort_order) as max_order FROM product_media WHERE product_id = ?'
  ).get(req.params.id) as any)?.max_order || 0;

  const insertStmt = db.prepare(
    'INSERT INTO product_media (product_id, url, media_type, sort_order) VALUES (?, ?, ?, ?)'
  );

  const mediaEntries: any[] = [];
  files.forEach((file, index) => {
    const mediaType = file.mimetype.startsWith('video/') ? 'video' : 'image';
    const url = `/uploads/${file.filename}`;
    insertStmt.run(product.id, url, mediaType, maxOrder + index + 1);
    mediaEntries.push({ url, mediaType });
  });

  res.status(201).json({ media: mediaEntries });
});

export default router;
