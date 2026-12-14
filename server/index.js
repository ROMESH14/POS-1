import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db, { checkpointDatabase, dbPath } from './db.js';
import authRouter from './routes/auth.js';
import productsRouter from './routes/products.js';
import salesRouter from './routes/sales.js';
import settingsRouter from './routes/settings.js';
import dashboardRouter from './routes/dashboard.js';
import { requireAuth, requireManager } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;
const clientDist =
  process.env.POS_CLIENT_DIST || path.join(__dirname, '../client/dist');

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    db_path: dbPath,
    desktop: Boolean(process.env.POS_DESKTOP),
  });
});

app.get('/api/backup', requireAuth, requireManager, (_req, res) => {
  try {
    checkpointDatabase();
    if (!fs.existsSync(dbPath)) {
      return res.status(404).json({ error: 'Database file not found' });
    }

    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="pos-backup-${stamp}.db"`
    );
    fs.createReadStream(dbPath).pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create backup' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/sales', salesRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/dashboard', dashboardRouter);

app.use(express.static(clientDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(clientDist, 'index.html'), (err) => {
    if (err) next();
  });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

const server = app.listen(PORT, '127.0.0.1', () => {
  console.log(`POS server listening on http://127.0.0.1:${PORT}`);
  console.log(`Database: ${dbPath}`);
});

server.on('error', (err) => {
  console.error('Failed to start POS server:', err);
  process.exit(1);
});
