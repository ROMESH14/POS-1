import { Router } from 'express';
import db from '../db.js';
import { requireAuth, requireManager } from '../auth.js';

const router = Router();

function roundMoney(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function toDateStr(d) {
  return d.toLocaleDateString('en-CA');
}

export function getPeriodRange(period, dateStr) {
  const safeDate =
    typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : toDateStr(new Date());
  const d = new Date(`${safeDate}T12:00:00`);
  const p = ['day', 'week', 'month', 'all'].includes(period) ? period : 'day';

  if (p === 'all') {
    return { period: p, from: null, to: null, label: 'All time', date: safeDate };
  }

  if (p === 'day') {
    return {
      period: p,
      from: safeDate,
      to: safeDate,
      label: safeDate,
      date: safeDate,
    };
  }

  if (p === 'week') {
    const day = d.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + mondayOffset);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const from = toDateStr(monday);
    const to = toDateStr(sunday);
    return {
      period: p,
      from,
      to,
      label: `${from} → ${to}`,
      date: safeDate,
    };
  }

  // month
  const from = `${safeDate.slice(0, 7)}-01`;
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const to = toDateStr(last);
  return {
    period: p,
    from,
    to,
    label: safeDate.slice(0, 7),
    date: safeDate,
  };
}

function dateClause(alias = '') {
  const col = alias ? `${alias}.created_at` : 'created_at';
  return `date(${col}) >= date(?) AND date(${col}) <= date(?)`;
}

router.get('/', requireAuth, requireManager, (req, res) => {
  try {
    const range = getPeriodRange(req.query.period, req.query.date);
    const params = range.from ? [range.from, range.to] : [];

    const salesWhere = range.from
      ? `WHERE ${dateClause()} AND status = 'completed'`
      : `WHERE status = 'completed'`;

    const stats = db
      .prepare(
        `SELECT
           COUNT(*) AS sale_count,
           COALESCE(SUM(total), 0) AS revenue,
           COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN total ELSE 0 END), 0) AS cash_total,
           COALESCE(SUM(CASE WHEN payment_method = 'card' THEN total ELSE 0 END), 0) AS card_total
         FROM sales
         ${salesWhere}`
      )
      .get(...params);

    const productCount = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
    const lowStock = db
      .prepare(
        `SELECT id, name, sku, stock, low_stock_threshold, category
         FROM products
         WHERE stock <= low_stock_threshold
         ORDER BY stock ASC, name COLLATE NOCASE
         LIMIT 10`
      )
      .all();

    const topWhere = range.from
      ? `WHERE ${dateClause('s')} AND s.status = 'completed'`
      : `WHERE s.status = 'completed'`;

    const topProducts = db
      .prepare(
        `SELECT si.name_at_sale AS name,
                SUM(si.qty) AS qty_sold,
                SUM(si.line_total) AS revenue
         FROM sale_items si
         INNER JOIN sales s ON s.id = si.sale_id
         ${topWhere}
         GROUP BY si.name_at_sale
         ORDER BY qty_sold DESC
         LIMIT 5`
      )
      .all(...params);

    const recentWhere = range.from
      ? `WHERE ${dateClause()}`
      : '';

    const recentSales = db
      .prepare(
        `SELECT id, created_at, total, payment_method, cashier_name, status
         FROM sales
         ${recentWhere}
         ORDER BY created_at DESC, id DESC
         LIMIT 12`
      )
      .all(...params);

    let period_breakdown = [];
    if (range.period !== 'day') {
      const breakWhere = range.from
        ? `WHERE ${dateClause()} AND status = 'completed'`
        : `WHERE status = 'completed'`;
      period_breakdown = db
        .prepare(
          `SELECT date(created_at) AS day,
                  COUNT(*) AS sale_count,
                  COALESCE(SUM(total), 0) AS revenue
           FROM sales
           ${breakWhere}
           GROUP BY date(created_at)
           ORDER BY day DESC
           LIMIT 62`
        )
        .all(...params)
        .map((row) => ({
          day: row.day,
          sale_count: row.sale_count,
          revenue: roundMoney(row.revenue),
        }));
    }

    res.json({
      period: range.period,
      date: range.date,
      from: range.from,
      to: range.to,
      label: range.label,
      sale_count: stats.sale_count,
      revenue: roundMoney(stats.revenue),
      cash_total: roundMoney(stats.cash_total),
      card_total: roundMoney(stats.card_total),
      product_count: productCount,
      low_stock_count: lowStock.length,
      low_stock: lowStock,
      top_products: topProducts.map((p) => ({
        ...p,
        revenue: roundMoney(p.revenue),
      })),
      recent_sales: recentSales,
      period_breakdown,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load dashboard' });
  }
});

export default router;
