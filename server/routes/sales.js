import { Router } from 'express';
import db from '../db.js';
import { requireAuth, requireManager } from '../auth.js';
import { getPeriodRange } from './dashboard.js';

const router = Router();

router.use(requireAuth);

function roundMoney(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function getSaleWithItems(saleId) {
  const sale = db
    .prepare(
      `SELECT id, created_at, subtotal, discount, total, paid, change_due, payment_method,
              status, cashier_id, cashier_name, voided_at, void_reason
       FROM sales WHERE id = ?`
    )
    .get(saleId);

  if (!sale) return null;

  const items = db
    .prepare(
      `SELECT id, sale_id, product_id, name_at_sale, price_at_sale, qty, line_total
       FROM sale_items WHERE sale_id = ? ORDER BY id`
    )
    .all(saleId);

  return { ...sale, items };
}

router.post('/', (req, res) => {
  try {
    const { items, paid, discount = 0, payment_method = 'cash' } = req.body ?? {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Sale must include at least one item' });
    }

    const method = String(payment_method || 'cash').toLowerCase();
    if (!['cash', 'card'].includes(method)) {
      return res.status(400).json({ error: 'Payment method must be cash or card' });
    }

    const paidNum = Number(paid);
    const discountNum = Number(discount ?? 0);

    if (!Number.isFinite(paidNum) || paidNum < 0) {
      return res.status(400).json({ error: 'Paid amount must be a non-negative number' });
    }
    if (!Number.isFinite(discountNum) || discountNum < 0) {
      return res.status(400).json({ error: 'Discount must be a non-negative number' });
    }

    const normalized = [];
    for (const line of items) {
      const productId = Number(line.product_id);
      const qty = Number(line.qty);

      if (!Number.isInteger(productId) || productId <= 0) {
        return res.status(400).json({ error: 'Each item needs a valid product_id' });
      }
      if (!Number.isInteger(qty) || qty <= 0) {
        return res.status(400).json({ error: 'Each item qty must be a positive integer' });
      }

      const existing = normalized.find((n) => n.product_id === productId);
      if (existing) {
        existing.qty += qty;
      } else {
        normalized.push({ product_id: productId, qty });
      }
    }

    const preparedLines = [];
    let subtotal = 0;

    for (const line of normalized) {
      const product = db
        .prepare('SELECT id, name, price, stock FROM products WHERE id = ?')
        .get(line.product_id);

      if (!product) {
        return res.status(400).json({ error: `Product ${line.product_id} not found` });
      }
      if (product.stock < line.qty) {
        return res.status(400).json({
          error: `Not enough stock for "${product.name}" (available: ${product.stock}, requested: ${line.qty})`,
        });
      }

      const lineTotal = roundMoney(product.price * line.qty);
      subtotal = roundMoney(subtotal + lineTotal);
      preparedLines.push({
        product_id: product.id,
        name_at_sale: product.name,
        price_at_sale: product.price,
        qty: line.qty,
        line_total: lineTotal,
      });
    }

    const total = roundMoney(Math.max(0, subtotal - discountNum));
    const effectivePaid = method === 'card' ? total : paidNum;

    if (method === 'cash' && effectivePaid + 1e-9 < total) {
      return res.status(400).json({
        error: `Paid amount (${effectivePaid}) is less than total (${total})`,
      });
    }

    const changeDue = method === 'cash' ? roundMoney(effectivePaid - total) : 0;
    let saleId;

    db.exec('BEGIN IMMEDIATE');
    try {
      const saleResult = db
        .prepare(
          `INSERT INTO sales (
             subtotal, discount, total, paid, change_due, payment_method,
             status, cashier_id, cashier_name
           ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?)`
        )
        .run(
          subtotal,
          discountNum,
          total,
          effectivePaid,
          changeDue,
          method,
          req.user.id,
          req.user.display_name
        );

      saleId = saleResult.lastInsertRowid;
      const insertItem = db.prepare(
        `INSERT INTO sale_items (sale_id, product_id, name_at_sale, price_at_sale, qty, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      const decStock = db.prepare(
        'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
      );

      for (const line of preparedLines) {
        insertItem.run(
          saleId,
          line.product_id,
          line.name_at_sale,
          line.price_at_sale,
          line.qty,
          line.line_total
        );

        const stockResult = decStock.run(line.qty, line.product_id, line.qty);
        if (stockResult.changes !== 1) {
          throw Object.assign(
            new Error(`Failed to decrement stock for "${line.name_at_sale}"`),
            { status: 409 }
          );
        }
      }

      db.exec('COMMIT');
    } catch (txErr) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw txErr;
    }

    res.status(201).json(getSaleWithItems(saleId));
  } catch (err) {
    const status = err?.status || 500;
    if (status >= 400 && status < 500) {
      return res.status(status).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to create sale' });
  }
});

router.get('/daily', (req, res) => {
  try {
    const range = getPeriodRange(req.query.period || 'day', req.query.date);
    const params = range.from ? [range.from, range.to] : [];
    const salesWhere = range.from
      ? 'WHERE date(created_at) >= date(?) AND date(created_at) <= date(?)'
      : '';
    const itemsWhere = range.from
      ? 'WHERE date(s.created_at) >= date(?) AND date(s.created_at) <= date(?)'
      : '';

    const sales = db
      .prepare(
        `SELECT id, created_at, subtotal, discount, total, paid, change_due, payment_method,
                status, cashier_id, cashier_name, voided_at, void_reason
         FROM sales
         ${salesWhere}
         ORDER BY created_at DESC, id DESC`
      )
      .all(...params);

    const itemsBySale = db
      .prepare(
        `SELECT si.id, si.sale_id, si.product_id, si.name_at_sale, si.price_at_sale, si.qty, si.line_total
         FROM sale_items si
         INNER JOIN sales s ON s.id = si.sale_id
         ${itemsWhere}
         ORDER BY si.id`
      )
      .all(...params);

    const itemsMap = new Map();
    for (const item of itemsBySale) {
      if (!itemsMap.has(item.sale_id)) itemsMap.set(item.sale_id, []);
      itemsMap.get(item.sale_id).push(item);
    }

    const salesWithItems = sales.map((sale) => ({
      ...sale,
      items: itemsMap.get(sale.id) || [],
    }));

    const completed = salesWithItems.filter((s) => s.status === 'completed');
    const revenueTotal = roundMoney(completed.reduce((sum, sale) => sum + Number(sale.total), 0));

    res.json({
      period: range.period,
      date: range.date,
      from: range.from,
      to: range.to,
      label: range.label,
      sale_count: completed.length,
      voided_count: salesWithItems.length - completed.length,
      revenue_total: revenueTotal,
      sales: salesWithItems,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load daily sales' });
  }
});

router.post('/:id/void', requireManager, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid sale id' });
    }

    const reason = String(req.body?.reason || 'Voided by manager').trim();
    const sale = getSaleWithItems(id);
    if (!sale) {
      return res.status(404).json({ error: 'Sale not found' });
    }
    if (sale.status === 'voided') {
      return res.status(400).json({ error: 'Sale is already voided' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      for (const item of sale.items) {
        if (item.product_id) {
          db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(
            item.qty,
            item.product_id
          );
        }
      }

      db.prepare(
        `UPDATE sales
         SET status = 'voided',
             voided_at = datetime('now', 'localtime'),
             void_reason = ?
         WHERE id = ?`
      ).run(reason, id);

      db.exec('COMMIT');
    } catch (txErr) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw txErr;
    }

    res.json(getSaleWithItems(id));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to void sale' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid sale id' });
    }

    const sale = getSaleWithItems(id);
    if (!sale) {
      return res.status(404).json({ error: 'Sale not found' });
    }

    res.json(sale);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load sale' });
  }
});

export default router;
