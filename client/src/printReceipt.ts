import type { Sale, StoreSettings } from './types';
import { DEFAULT_SETTINGS } from './types';
import { formatMoney } from './money';
import { paperWidthCss } from './paper';

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildReceiptHtml(sale: Sale, template: StoreSettings = DEFAULT_SETTINGS) {
  const settings = { ...DEFAULT_SETTINGS, ...template };

  const items = sale.items
    .map(
      (item) => `
      <div class="item">
        <div class="line">
          <span>${escapeHtml(item.name_at_sale)} x${item.qty}</span>
          <span>${formatMoney(item.line_total)}</span>
        </div>
        <div class="meta">@ ${formatMoney(item.price_at_sale)}</div>
      </div>`
    )
    .join('');

  const discountRow =
    sale.discount > 0
      ? `<div class="line"><span>Discount</span><span>-${formatMoney(sale.discount)}</span></div>`
      : '';

  const logo = settings.logo_data
    ? `<div class="center"><img class="logo" src="${settings.logo_data}" alt="Store logo" /></div>`
    : '';

  const header = settings.receipt_header
    ? `<div class="center muted">${escapeHtml(settings.receipt_header)}</div>`
    : '';

  const address = settings.store_address
    ? `<div class="center muted">${escapeHtml(settings.store_address)}</div>`
    : '';

  const phone = settings.store_phone
    ? `<div class="center muted">${escapeHtml(settings.store_phone)}</div>`
    : '';

  const cashier =
    settings.show_cashier && sale.cashier_name
      ? `<div class="center muted">Cashier: ${escapeHtml(sale.cashier_name)}</div>`
      : '';

  const widthCss = paperWidthCss(settings);
  const fontSize = settings.paper_type === 'a4' ? '14px' : settings.paper_width === '58' ? '11px' : '13px';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Receipt #${sale.id}</title>
  <style>
    * { box-sizing: border-box; }
    @page { margin: 4mm; size: auto; }
    body {
      margin: 0;
      padding: 12px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: ${fontSize};
      color: #000;
      background: #fff;
    }
    .receipt { width: ${widthCss}; max-width: 100%; margin: 0 auto; }
    h1 { font-size: 1.25em; margin: 0 0 6px; text-align: center; }
    .center { text-align: center; }
    .muted { color: #444; }
    .line { display: flex; justify-content: space-between; gap: 12px; }
    .meta { font-size: 0.85em; color: #555; margin-bottom: 6px; }
    .divider { border: none; border-top: 1px dashed #999; margin: 10px 0; }
    .item { margin-bottom: 4px; }
    .logo {
      max-width: 70%;
      max-height: 70px;
      object-fit: contain;
      margin: 0 auto 8px;
      display: block;
    }
    .actions { margin-top: 18px; text-align: center; }
    .actions button {
      font: inherit;
      padding: 8px 14px;
      margin: 0 4px;
      cursor: pointer;
    }
    @media print {
      body { padding: 0; }
      .actions { display: none !important; }
      .receipt { width: ${widthCss}; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    ${logo}
    <h1>${escapeHtml(settings.store_name)}</h1>
    ${header}
    ${address}
    ${phone}
    <div class="center muted">Sale #${sale.id}</div>
    <div class="center">${escapeHtml(sale.created_at)}</div>
    ${cashier}
    <hr class="divider" />
    ${items}
    <hr class="divider" />
    <div class="line"><span>Subtotal</span><span>${formatMoney(sale.subtotal)}</span></div>
    ${discountRow}
    <div class="line"><strong>Total</strong><strong>${formatMoney(sale.total)}</strong></div>
    <div class="line"><span>Paid (${escapeHtml(sale.payment_method)})</span><span>${formatMoney(sale.paid)}</span></div>
    <div class="line"><span>Change</span><span>${formatMoney(sale.change_due)}</span></div>
    <hr class="divider" />
    <div class="center">${escapeHtml(settings.receipt_footer)}</div>
  </div>
  <div class="actions">
    <button type="button" onclick="window.print()">Print</button>
    <button type="button" onclick="window.close()">Close</button>
  </div>
</body>
</html>`;
}

export function printReceipt(sale: Sale, template: StoreSettings = DEFAULT_SETTINGS) {
  const html = buildReceiptHtml(sale, template);
  const printWindow = window.open('', '_blank', 'width=420,height=640');

  if (!printWindow) {
    window.print();
    return false;
  }

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  printWindow.setTimeout(() => {
    printWindow.print();
  }, 250);

  return true;
}
