import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import db from '../database';
import { generateToken, authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/register', async (req: Request, res: Response) => {
  try {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password) {
      res.status(400).json({ error: 'Username, email, and password are required' });
      return;
    }

    const validRoles = ['buyer', 'seller', 'both'];
    const userRole = validRoles.includes(role) ? role : 'buyer';

    const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
    if (existing) {
      res.status(409).json({ error: 'Username or email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const walletAddress = 'MPC_' + uuidv4().replace(/-/g, '');

    const result = db.prepare(
      'INSERT INTO users (username, email, password_hash, role, wallet_address) VALUES (?, ?, ?, ?, ?)'
    ).run(username, email, passwordHash, userRole, walletAddress);

    const userId = result.lastInsertRowid as number;

    db.prepare('INSERT INTO wallets (user_id, balance, staked_amount) VALUES (?, 0, 0)').run(userId);

    const token = generateToken({
      userId,
      username,
      walletAddress,
      role: userRole,
    });

    res.status(201).json({
      token,
      user: { id: userId, username, email, role: userRole, walletAddress },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    const user = db.prepare(
      'SELECT id, username, email, password_hash, role, wallet_address FROM users WHERE email = ?'
    ).get(email) as any;

    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = generateToken({
      userId: user.id,
      username: user.username,
      walletAddress: user.wallet_address,
      role: user.role,
    });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        walletAddress: user.wallet_address,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', authMiddleware, (req: AuthRequest, res: Response) => {
  const user = db.prepare(
    'SELECT u.id, u.username, u.email, u.role, u.wallet_address, u.avatar_url, u.bio, u.created_at, w.balance, w.staked_amount FROM users u JOIN wallets w ON w.user_id = u.id WHERE u.id = ?'
  ).get(req.user!.userId) as any;

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    walletAddress: user.wallet_address,
    avatarUrl: user.avatar_url,
    bio: user.bio,
    createdAt: user.created_at,
    balance: user.balance,
    stakedAmount: user.staked_amount,
  });
});

export default router;
