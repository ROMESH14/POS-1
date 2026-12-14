import { Router } from 'express';
import db from '../db.js';
import { requireAuth, requireManager } from '../auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';

    let sql = `SELECT id, name, sku, category, price, stock, low_stock_threshold, created_at
               FROM products WHERE 1=1`;
    const params = [];

    if (q) {
      sql += ` AND (name LIKE ? OR sku LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`);
    }
    if (category && category !== 'All') {
      sql += ` AND category = ?`;
      params.push(category);
    }

    sql += ` ORDER BY name COLLATE NOCASE`;
    const products = db.prepare(sql).all(...params);
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to list products' });
  }
});

router.get('/categories', (_req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT DISTINCT category FROM products
         WHERE category IS NOT NULL AND category != ''
         ORDER BY category COLLATE NOCASE`
      )
      .all();
    res.json(rows.map((r) => r.category));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to list categories' });
  }
});

router.post('/import', requireManager, (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : null;
    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'No products to import' });
    }
    if (items.length > 2000) {
      return res.status(400).json({ error: 'Import is limited to 2000 rows at a time' });
    }

    const findBySku = db.prepare('SELECT id FROM products WHERE sku = ? COLLATE NOCASE');
    const insert = db.prepare(
      `INSERT INTO products (name, sku, category, price, stock, low_stock_threshold)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const update = db.prepare(
      `UPDATE products
       SET name = ?, sku = ?, category = ?, price = ?, stock = ?, low_stock_threshold = ?
       WHERE id = ?`
    );

    const result = {
      created: 0,
      updated: 0,
      skipped: 0,
      errors: [],
    };

    db.exec('BEGIN IMMEDIATE');
    try {
      for (const [index, raw] of items.entries()) {
        const rowNum = index + 2; // template header is row 1
        const name = String(raw?.name ?? '').trim();
        const sku = String(raw?.sku ?? '').trim();
        const category = String(raw?.category ?? 'General').trim() || 'General';
        const priceNum = Number(raw?.price);
        const stockNum =
          raw?.stock === undefined || raw?.stock === null || raw?.stock === ''
            ? 0
            : Number(raw.stock);
        const threshold =
          raw?.low_stock_threshold === undefined ||
          raw?.low_stock_threshold === null ||
          raw?.low_stock_threshold === ''
            ? 5
            : Number(raw.low_stock_threshold);

        if (!name && !sku) {
          result.skipped += 1;
          continue;
        }
        if (!name || name.length < 2) {
          result.errors.push(`Row ${rowNum}: name is required`);
          continue;
        }
        if (!sku || !/^[A-Za-z0-9][A-Za-z0-9-_]*$/.test(sku)) {
          result.errors.push(`Row ${rowNum}: invalid SKU`);
          continue;
        }
        if (!Number.isFinite(priceNum) || priceNum <= 0) {
          result.errors.push(`Row ${rowNum}: price must be greater than 0`);
          continue;
        }
        if (!Number.isInteger(stockNum) || stockNum < 0) {
          result.errors.push(`Row ${rowNum}: stock must be a whole number >= 0`);
          continue;
        }
        if (!Number.isInteger(threshold) || threshold < 0) {
          result.errors.push(`Row ${rowNum}: low_stock_threshold must be a whole number >= 0`);
          continue;
        }

        const existing = findBySku.get(sku);
        if (existing) {
          update.run(name, sku, category, priceNum, stockNum, threshold, existing.id);
          result.updated += 1;
        } else {
          insert.run(name, sku, category, priceNum, stockNum, threshold);
          result.created += 1;
        }
      }

      db.exec('COMMIT');
    } catch (txErr) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore rollback errors
      }
      throw txErr;
    }

    res.json({
      ok: true,
      created: result.created,
      updated: result.updated,
      skipped: result.skipped,
      errors: result.errors.slice(0, 20),
      error_count: result.errors.length,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to import products' });
  }
});

router.post('/', requireManager, (req, res) => {
  try {
    const { name, sku, price, stock, category, low_stock_threshold } = req.body ?? {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Name is required' });
    }
    if (!sku || typeof sku !== 'string' || !sku.trim()) {
      return res.status(400).json({ error: 'SKU is required' });
    }

    const priceNum = Number(price);
    const stockNum = stock === undefined || stock === null || stock === '' ? 0 : Number(stock);
    const threshold =
      low_stock_threshold === undefined || low_stock_threshold === null || low_stock_threshold === ''
        ? 5
        : Number(low_stock_threshold);
    const categoryName = String(category || 'General').trim() || 'General';

    if (!name.trim() || name.trim().length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters' });
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9-_]*$/.test(sku.trim())) {
      return res.status(400).json({ error: 'SKU must use letters, numbers, - or _ only' });
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      return res.status(400).json({ error: 'Price must be greater than 0' });
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer' });
    }
    if (!Number.isInteger(threshold) || threshold < 0) {
      return res.status(400).json({ error: 'Low stock threshold must be a non-negative integer' });
    }

    const result = db
      .prepare(
        `INSERT INTO products (name, sku, category, price, stock, low_stock_threshold)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(name.trim(), sku.trim(), categoryName, priceNum, stockNum, threshold);

    const product = db
      .prepare(
        `SELECT id, name, sku, category, price, stock, low_stock_threshold, created_at
         FROM products WHERE id = ?`
      )
      .get(result.lastInsertRowid);

    res.status(201).json(product);
  } catch (err) {
    if (String(err?.message ?? err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'SKU already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

router.put('/:id', requireManager, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product id' });
    }

    const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const { name, sku, price, stock, category, low_stock_threshold } = req.body ?? {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Name is required' });
    }
    if (!sku || typeof sku !== 'string' || !sku.trim()) {
      return res.status(400).json({ error: 'SKU is required' });
    }

    const priceNum = Number(price);
    const stockNum = Number(stock);
    const threshold = Number(low_stock_threshold ?? 5);
    const categoryName = String(category || 'General').trim() || 'General';

    if (!name.trim() || name.trim().length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters' });
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9-_]*$/.test(sku.trim())) {
      return res.status(400).json({ error: 'SKU must use letters, numbers, - or _ only' });
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      return res.status(400).json({ error: 'Price must be greater than 0' });
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      return res.status(400).json({ error: 'Stock must be a non-negative integer' });
    }
    if (!Number.isInteger(threshold) || threshold < 0) {
      return res.status(400).json({ error: 'Low stock threshold must be a non-negative integer' });
    }

    db.prepare(
      `UPDATE products
       SET name = ?, sku = ?, category = ?, price = ?, stock = ?, low_stock_threshold = ?
       WHERE id = ?`
    ).run(name.trim(), sku.trim(), categoryName, priceNum, stockNum, threshold, id);

    const product = db
      .prepare(
        `SELECT id, name, sku, category, price, stock, low_stock_threshold, created_at
         FROM products WHERE id = ?`
      )
      .get(id);

    res.json(product);
  } catch (err) {
    if (String(err?.message ?? err).includes('UNIQUE')) {
      return res.status(409).json({ error: 'SKU already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

router.delete('/:id', requireManager, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product id' });
    }

    const existing = db
      .prepare(
        `SELECT id, name, sku FROM products WHERE id = ?`
      )
      .get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Past sale lines keep the product name; product_id becomes NULL via FK.
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ ok: true, id: existing.id, name: existing.name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

router.post('/:id/stock', requireManager, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid product id' });
    }

    const delta = Number(req.body?.delta);
    if (!Number.isInteger(delta) || delta === 0) {
      return res.status(400).json({ error: 'Delta must be a non-zero integer' });
    }

    const existing = db.prepare('SELECT id, stock FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const nextStock = existing.stock + delta;
    if (nextStock < 0) {
      return res.status(400).json({
        error: `Stock cannot go below zero (current: ${existing.stock})`,
      });
    }

    db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(nextStock, id);

    const product = db
      .prepare(
        `SELECT id, name, sku, category, price, stock, low_stock_threshold, created_at
         FROM products WHERE id = ?`
      )
      .get(id);

    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to adjust stock' });
  }
});

export default router;
