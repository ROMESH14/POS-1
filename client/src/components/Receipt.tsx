import type { Sale, StoreSettings } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { formatMoney } from '../money';
import { paperWidthCss } from '../paper';
import { printReceipt } from '../printReceipt';

interface ReceiptProps {
  sale: Sale;
  template?: StoreSettings;
  onClose?: () => void;
  showActions?: boolean;
}

export default function Receipt({
  sale,
  template = DEFAULT_SETTINGS,
  onClose,
  showActions = true,
}: ReceiptProps) {
  const settings = { ...DEFAULT_SETTINGS, ...template };
  const width = paperWidthCss(settings);

  return (
    <div className="receipt-panel" style={{ width: `min(${width}, 100%)` }}>
      <div
        className={`receipt receipt-width-${settings.paper_width}`}
        id="printable-receipt"
        style={{ width }}
      >
        {settings.logo_data && (
          <div className="center">
            <img className="receipt-logo" src={settings.logo_data} alt="Store logo" />
          </div>
        )}
        <h2>{settings.store_name}</h2>
        {settings.receipt_header && (
          <div className="center muted">{settings.receipt_header}</div>
        )}
        {settings.store_address && (
          <div className="center muted">{settings.store_address}</div>
        )}
        {settings.store_phone && (
          <div className="center muted">{settings.store_phone}</div>
        )}
        <div className="center muted">Sale #{sale.id}</div>
        <div className="center">{sale.created_at}</div>
        {settings.show_cashier && sale.cashier_name && (
          <div className="center muted">Cashier: {sale.cashier_name}</div>
        )}
        <hr className="divider" />
        <div className="receipt-items">
          {sale.items.map((item) => (
            <div key={item.id}>
              <div className="line">
                <span>
                  {item.name_at_sale} x{item.qty}
                </span>
                <span>{formatMoney(item.line_total)}</span>
              </div>
              <div className="muted" style={{ fontSize: '0.8rem' }}>
                @ {formatMoney(item.price_at_sale)}
              </div>
            </div>
          ))}
        </div>
        <hr className="divider" />
        <div className="line">
          <span>Subtotal</span>
          <span>{formatMoney(sale.subtotal)}</span>
        </div>
        {sale.discount > 0 && (
          <div className="line">
            <span>Discount</span>
            <span>-{formatMoney(sale.discount)}</span>
          </div>
        )}
        <div className="line">
          <strong>Total</strong>
          <strong>{formatMoney(sale.total)}</strong>
        </div>
        <div className="line">
          <span>Paid ({sale.payment_method})</span>
          <span>{formatMoney(sale.paid)}</span>
        </div>
        <div className="line">
          <span>Change</span>
          <span>{formatMoney(sale.change_due)}</span>
        </div>
        <hr className="divider" />
        <div className="center">{settings.receipt_footer}</div>
      </div>

      {showActions && (
        <div className="row wrap no-print" style={{ marginTop: '0.85rem' }}>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => printReceipt(sale, settings)}
          >
            Print Receipt
          </button>
          {onClose && (
            <button className="btn" type="button" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      )}
    </div>
  );
}
