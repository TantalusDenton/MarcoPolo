import { Router, Response } from 'express';
import db from '../database';

const router = Router();

router.get('/', (req, res: Response) => {
  const q = (req.query.q as string || '').trim();
  const category = req.query.category as string;
  const minPrice = parseFloat(req.query.minPrice as string) || 0;
  const maxPrice = parseFloat(req.query.maxPrice as string) || Infinity;
  const sortBy = req.query.sortBy as string || 'relevance';
  const page = parseInt(req.query.page as string) || 1;
  const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
  const offset = (page - 1) * limit;

  if (!q) {
    res.status(400).json({ error: 'Search query is required' });
    return;
  }

  let query = `
    SELECT p.*,
      u.username as seller_name,
      (SELECT AVG(score) FROM ratings WHERE product_id = p.id) as avg_rating,
      (SELECT COUNT(*) FROM ratings WHERE product_id = p.id) as rating_count,
      (SELECT url FROM product_media WHERE product_id = p.id ORDER BY sort_order LIMIT 1) as thumbnail
    FROM products p
    JOIN users u ON u.id = p.seller_id
    WHERE p.active = 1
      AND (p.title LIKE ? OR p.description LIKE ?)
      AND p.price >= ?
  `;
  const searchTerm = `%${q}%`;
  const params: any[] = [searchTerm, searchTerm, minPrice];

  if (maxPrice !== Infinity) {
    query += ' AND p.price <= ?';
    params.push(maxPrice);
  }

  if (category) {
    query += ' AND p.category = ?';
    params.push(category);
  }

  const countQuery = query.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) as total FROM');
  const total = (db.prepare(countQuery).get(...params) as any).total;

  switch (sortBy) {
    case 'price_asc':
      query += ' ORDER BY p.price ASC';
      break;
    case 'price_desc':
      query += ' ORDER BY p.price DESC';
      break;
    case 'rating':
      query += ' ORDER BY avg_rating DESC NULLS LAST';
      break;
    case 'newest':
      query += ' ORDER BY p.created_at DESC';
      break;
    default:
      query += ' ORDER BY p.created_at DESC';
  }

  query += ' LIMIT ? OFFSET ?';
  params.push(limit, offset);

  const products = db.prepare(query).all(...params);

  res.json({
    products,
    query: q,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

router.get('/categories', (_req, res: Response) => {
  const categories = db.prepare(
    'SELECT DISTINCT category, COUNT(*) as count FROM products WHERE active = 1 GROUP BY category ORDER BY count DESC'
  ).all();
  res.json(categories);
});

export default router;
