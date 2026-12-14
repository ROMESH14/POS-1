import { formatMoney } from '../money';
import type { CartLine } from '../types';

interface CartProps {
  lines: CartLine[];
  onQtyChange: (productId: number, qty: number) => void;
  onRemove: (productId: number) => void;
}

export default function Cart({ lines, onQtyChange, onRemove }: CartProps) {
  if (lines.length === 0) {
    return <p className="muted">Cart is empty. Tap a product or search and press Enter.</p>;
  }

  return (
    <table className="cart-table">
      <thead>
        <tr>
          <th>Item</th>
          <th>Qty</th>
          <th>Price</th>
          <th>Total</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.product_id}>
            <td>
              <strong>{line.name}</strong>
              <div className="muted" style={{ fontSize: '0.8rem' }}>
                In stock: {line.stock}
              </div>
            </td>
            <td>
              <div className="row">
                <button
                  className="btn btn-sm"
                  type="button"
                  onClick={() => onQtyChange(line.product_id, line.qty - 1)}
                >
                  −
                </button>
                <input
                  className="qty-input"
                  type="number"
                  min={1}
                  max={line.stock}
                  value={line.qty}
                  onChange={(e) => onQtyChange(line.product_id, Number(e.target.value))}
                />
                <button
                  className="btn btn-sm"
                  type="button"
                  onClick={() => onQtyChange(line.product_id, line.qty + 1)}
                >
                  +
                </button>
              </div>
            </td>
            <td>{formatMoney(line.price)}</td>
            <td>{formatMoney(line.price * line.qty)}</td>
            <td>
              <button className="btn btn-danger btn-sm" type="button" onClick={() => onRemove(line.product_id)}>
                Remove
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
