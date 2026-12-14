import { Router } from 'express';
import db from '../db.js';
import { requireAuth, requireManager } from '../auth.js';

const router = Router();

const DEFAULTS = {
  store_name: 'Small Store',
  store_address: '',
  store_phone: '',
  receipt_header: '',
  receipt_footer: 'Thank you for shopping with us!',
  logo_data: '',
  show_cashier: '1',
  paper_type: 'thermal',
  paper_width: '80',
};

const MAX_LOGO_CHARS = 900_000;
const PAPER_TYPES = new Set(['thermal', 'a4']);
const PAPER_WIDTHS = new Set(['58', '72', '80', '210']);

function normalizePaper(type, width) {
  const paperType = PAPER_TYPES.has(String(type || '')) ? String(type) : 'thermal';
  let paperWidth = String(width || '');

  if (paperType === 'a4') {
    paperWidth = '210';
  } else if (!['58', '72', '80'].includes(paperWidth)) {
    paperWidth = '80';
  }

  return { paper_type: paperType, paper_width: paperWidth };
}

function readSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const settings = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const paper = normalizePaper(
    settings.paper_type || DEFAULTS.paper_type,
    settings.paper_width || DEFAULTS.paper_width
  );

  return {
    store_name: settings.store_name || DEFAULTS.store_name,
    store_address: settings.store_address || DEFAULTS.store_address,
    store_phone: settings.store_phone || DEFAULTS.store_phone,
    receipt_header: settings.receipt_header || DEFAULTS.receipt_header,
    receipt_footer: settings.receipt_footer || DEFAULTS.receipt_footer,
    logo_data: settings.logo_data || DEFAULTS.logo_data,
    show_cashier: settings.show_cashier === '0' ? false : true,
    paper_type: paper.paper_type,
    paper_width: paper.paper_width,
  };
}

router.get('/', requireAuth, (_req, res) => {
  try {
    res.json(readSettings());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

router.put('/', requireAuth, requireManager, (req, res) => {
  try {
    const storeName = String(req.body?.store_name || '').trim();
    const storeAddress = String(req.body?.store_address || '').trim();
    const storePhone = String(req.body?.store_phone || '').trim();
    const receiptHeader = String(req.body?.receipt_header || '').trim();
    const receiptFooter = String(req.body?.receipt_footer || '').trim();
    const showCashier = req.body?.show_cashier === false || req.body?.show_cashier === '0' ? '0' : '1';
    const paper = normalizePaper(req.body?.paper_type, req.body?.paper_width);

    if (!PAPER_TYPES.has(paper.paper_type) || !PAPER_WIDTHS.has(paper.paper_width)) {
      return res.status(400).json({ error: 'Invalid paper size or width' });
    }

    let logoData = req.body?.logo_data;
    if (logoData === undefined) {
      logoData = readSettings().logo_data;
    } else if (logoData === null || logoData === '') {
      logoData = '';
    } else {
      logoData = String(logoData);
      if (!logoData.startsWith('data:image/')) {
        return res.status(400).json({ error: 'Logo must be an image file' });
      }
      if (logoData.length > MAX_LOGO_CHARS) {
        return res.status(400).json({ error: 'Logo is too large. Use an image under about 500KB.' });
      }
    }

    if (!storeName) {
      return res.status(400).json({ error: 'Store name is required' });
    }

    const upsert = db.prepare(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    );

    upsert.run('store_name', storeName);
    upsert.run('store_address', storeAddress);
    upsert.run('store_phone', storePhone);
    upsert.run('receipt_header', receiptHeader);
    upsert.run('receipt_footer', receiptFooter || DEFAULTS.receipt_footer);
    upsert.run('logo_data', logoData);
    upsert.run('show_cashier', showCashier);
    upsert.run('paper_type', paper.paper_type);
    upsert.run('paper_width', paper.paper_width);

    res.json(readSettings());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save settings' });
  }
});

export default router;
