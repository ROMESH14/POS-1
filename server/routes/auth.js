import { Router } from 'express';
import db, { hashNewPassword, verifyPassword } from '../db.js';
import {
  createSession,
  destroySession,
  requireAuth,
  requireManager,
} from '../auth.js';

const router = Router();

router.post('/login', (req, res) => {
  try {
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '');

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = db
      .prepare(
        `SELECT id, username, display_name, role, password_hash, salt
         FROM users WHERE username = ? COLLATE NOCASE`
      )
      .get(username);

    if (!user || !verifyPassword(password, user.salt, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const session = createSession(user.id);
    res.json({
      token: session.token,
      expires_at: session.expires_at,
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.post('/logout', requireAuth, (req, res) => {
  destroySession(req.token);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.get('/users', requireAuth, requireManager, (_req, res) => {
  const users = db
    .prepare(
      `SELECT id, username, display_name, role, created_at
       FROM users ORDER BY role DESC, username`
    )
    .all();
  res.json(users);
});

router.post('/users', requireAuth, requireManager, (req, res) => {
  try {
    const username = String(req.body?.username || '').trim();
    const displayName = String(req.body?.display_name || '').trim();
    const role = String(req.body?.role || 'cashier');
    const password = String(req.body?.password || '');

    if (!username || !displayName || !password) {
      return res.status(400).json({ error: 'Username, display name, and password are required' });
    }
    if (!['manager', 'cashier'].includes(role)) {
      return res.status(400).json({ error: 'Role must be manager or cashier' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Password must be at least 4 characters' });
    }

    const { hash, salt } = hashNewPassword(password);
    const result = db
      .prepare(
        `INSERT INTO users (username, display_name, role, password_hash, salt)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(username, displayName, role, hash, salt);

    const created = db
      .prepare(
        `SELECT id, username, display_name, role, created_at FROM users WHERE id = ?`
      )
      .get(result.lastInsertRowid);

    res.status(201).json(created);
  } catch (err) {
    if (String(err?.message ?? err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Username already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

router.post('/change-password', requireAuth, (req, res) => {
  try {
    const currentPassword = String(req.body?.current_password || '');
    const newPassword = String(req.body?.new_password || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }
    if (newPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters' });
    }

    const user = db
      .prepare('SELECT id, password_hash, salt FROM users WHERE id = ?')
      .get(req.user.id);

    if (!user || !verifyPassword(currentPassword, user.salt, user.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const { hash, salt } = hashNewPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, salt = ? WHERE id = ?').run(
      hash,
      salt,
      user.id
    );

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

export default router;
