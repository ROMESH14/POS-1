import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { createSale, getCategories, getProducts, getSettings } from '../api';
import Cart from '../components/Cart';
import Receipt from '../components/Receipt';
import { printReceipt } from '../printReceipt';
import { CURRENCY, formatAmount, formatMoney } from '../money';
import type { CartLine, Product, Sale, StoreSettings } from '../types';
import { DEFAULT_SETTINGS } from '../types';

const HOLD_KEY = 'pos_held_cart';

export default function Pos() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paid, setPaid] = useState('');
  const [discount, setDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card'>('cash');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);

  async function loadProducts(search = query, selectedCategory = category) {
    setLoading(true);
    try {
      const [data, cats, storeSettings] = await Promise.all([
        getProducts(search, selectedCategory),
        getCategories(),
        getSettings(),
      ]);
      setProducts(data);
      setCategories(cats);
      setSettings({ ...DEFAULT_SETTINGS, ...storeSettings });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProducts('', 'All');
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void loadProducts(query, category);
    }, 180);
    return () => window.clearTimeout(handle);
  }, [query, category]);

  const subtotal = useMemo(
    () => cart.reduce((sum, line) => sum + line.price * line.qty, 0),
    [cart]
  );
  const discountNum = Number(discount) || 0;
  const total = Math.max(0, subtotal - discountNum);
  const paidNum = paymentMethod === 'card' ? total : Number(paid) || 0;
  const changeDue = paymentMethod === 'cash' ? Math.max(0, paidNum - total) : 0;

  function addToCart(product: Product) {
    setError('');
    setMessage('');
    if (product.stock <= 0) {
      setError(`"${product.name}" is out of stock`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((line) => line.product_id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) {
          setError(`Not enough stock for "${product.name}" (available: ${product.stock})`);
          return prev;
        }
        return prev.map((line) =>
          line.product_id === product.id
            ? { ...line, qty: line.qty + 1, stock: product.stock, price: product.price }
            : line
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          qty: 1,
        },
      ];
    });
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    if (products.length === 1) {
      addToCart(products[0]);
      setQuery('');
      return;
    }
    const exact = products.find(
      (p) =>
        p.sku.toLowerCase() === query.trim().toLowerCase() ||
        p.name.toLowerCase() === query.trim().toLowerCase()
    );
    if (exact) {
      addToCart(exact);
      setQuery('');
    }
  }

  function updateQty(productId: number, qty: number) {
    setError('');
    if (qty < 1) {
      setCart((prev) => prev.filter((line) => line.product_id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((line) => {
        if (line.product_id !== productId) return line;
        if (qty > line.stock) {
          setError(`Not enough stock for "${line.name}" (available: ${line.stock})`);
          return { ...line, qty: line.stock };
        }
        return { ...line, qty };
      })
    );
  }

  function removeLine(productId: number) {
    setCart((prev) => prev.filter((line) => line.product_id !== productId));
  }

  function holdCart() {
    if (cart.length === 0) {
      setError('Nothing to hold');
      return;
    }
    localStorage.setItem(
      HOLD_KEY,
      JSON.stringify({ cart, discount, paymentMethod, paid })
    );
    setCart([]);
    setPaid('');
    setDiscount('0');
    setMessage('Cart held. You can recall it later.');
  }

  function recallCart() {
    const raw = localStorage.getItem(HOLD_KEY);
    if (!raw) {
      setError('No held cart found');
      return;
    }
    try {
      const held = JSON.parse(raw) as {
        cart: CartLine[];
        discount?: string;
        paymentMethod?: 'cash' | 'card';
        paid?: string;
      };
      setCart(held.cart || []);
      setDiscount(held.discount || '0');
      setPaymentMethod(held.paymentMethod || 'cash');
      setPaid(held.paid || '');
      localStorage.removeItem(HOLD_KEY);
      setMessage('Held cart restored');
      setError('');
    } catch {
      setError('Held cart data is invalid');
    }
  }

  async function completeSale() {
    setError('');
    setMessage('');
    if (cart.length === 0) {
      setError('Add at least one item to the cart');
      return;
    }
    for (const line of cart) {
      if (line.qty > line.stock) {
        setError(`Not enough stock for "${line.name}" (available: ${line.stock})`);
        return;
      }
    }
    if (paymentMethod === 'cash' && paidNum + 1e-9 < total) {
      setError(`Paid amount must cover the total (${formatMoney(total)})`);
      return;
    }

    setSubmitting(true);
    try {
      const sale = await createSale({
        items: cart.map((line) => ({ product_id: line.product_id, qty: line.qty })),
        paid: paymentMethod === 'card' ? total : paidNum,
        discount: discountNum,
        payment_method: paymentMethod,
      });
      setCompletedSale(sale);
      setCart([]);
      setPaid('');
      setDiscount('0');
      setPaymentMethod('cash');
      setQuery('');
      await loadProducts('', category);
      window.setTimeout(() => printReceipt(sale, settings), 150);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete sale');
      await loadProducts(query, category);
    } finally {
      setSubmitting(false);
    }
  }

  const allCategories = ['All', ...categories.filter((c) => c && c !== 'All')];

  return (
    <div className="page">
      <div className="grid-2 no-print">
        <section className="panel stack">
          <div className="row wrap" style={{ justifyContent: 'space-between' }}>
            <h2 className="panel-title" style={{ margin: 0 }}>
              Products
            </h2>
            <span className="muted">{products.length} shown</span>
          </div>

          <form onSubmit={handleSearchSubmit}>
            <input
              className="search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or SKU, then Enter"
              autoFocus
            />
          </form>

          <div className="category-chips">
            {allCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="muted">Loading products…</p>
          ) : products.length === 0 ? (
            <p className="muted">No products found. Add stock in Back Office.</p>
          ) : (
            <div className="product-list">
              {products.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  className={`product-card ${product.stock <= 0 ? 'out' : ''}`}
                  onClick={() => addToCart(product)}
                  disabled={product.stock <= 0}
                >
                  <strong>{product.name}</strong>
                  <span className="category">{product.category || 'General'}</span>
                  <span className="sku">{product.sku}</span>
                  <span className="muted">Stock: {product.stock}</span>
                  <span className="price">{formatMoney(product.price)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="panel stack">
          <h2 className="panel-title">Current Sale</h2>
          {error && <div className="error-banner">{error}</div>}
          {message && <div className="success-banner">{message}</div>}

          <Cart lines={cart} onQtyChange={updateQty} onRemove={removeLine} />

          <div className="pay-toggle">
            <button
              type="button"
              className={`pay-option ${paymentMethod === 'cash' ? 'active' : ''}`}
              onClick={() => setPaymentMethod('cash')}
            >
              Cash
            </button>
            <button
              type="button"
              className={`pay-option ${paymentMethod === 'card' ? 'active' : ''}`}
              onClick={() => {
                setPaymentMethod('card');
                setPaid(formatAmount(total));
              }}
            >
              Card
            </button>
          </div>

          <div className="totals">
            <div className="line">
              <span>Subtotal</span>
              <strong>{formatMoney(subtotal)}</strong>
            </div>
            <div className="row wrap">
              <div className="field">
                <label htmlFor="discount">Discount ({CURRENCY})</label>
                <div className="input-with-prefix money-affix">
                  <span className="input-prefix">{CURRENCY}</span>
                  <input
                    id="discount"
                    className="money-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                  />
                </div>
              </div>
              {paymentMethod === 'cash' && (
                <div className="field">
                  <label htmlFor="paid">Amount Paid ({CURRENCY})</label>
                  <div className="input-with-prefix money-affix">
                    <span className="input-prefix">{CURRENCY}</span>
                    <input
                      id="paid"
                      className="money-input"
                      type="number"
                      min="0"
                      step="0.01"
                      value={paid}
                      onChange={(e) => setPaid(e.target.value)}
                      placeholder={formatAmount(total)}
                    />
                  </div>
                </div>
              )}
            </div>
            <div className="line grand">
              <span>Total</span>
              <span>{formatMoney(total)}</span>
            </div>
            <div className="line">
              <span>Change Due</span>
              <strong>{formatMoney(changeDue)}</strong>
            </div>
          </div>

          <div className="row wrap">
            <button
              className="btn btn-accent"
              type="button"
              disabled={submitting || cart.length === 0}
              onClick={() => void completeSale()}
            >
              {submitting ? 'Saving…' : 'Complete Sale'}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setPaid(formatAmount(total))}
            >
              Exact
            </button>
            <button className="btn" type="button" onClick={holdCart}>
              Hold
            </button>
            <button className="btn" type="button" onClick={recallCart}>
              Recall
            </button>
            <button
              className="btn btn-danger"
              type="button"
              onClick={() => {
                setCart([]);
                setPaid('');
                setDiscount('0');
                setError('');
                setMessage('');
              }}
            >
              Clear
            </button>
          </div>

          <div className="hint-bar">
            <span>Enter on search adds exact/single match</span>
            <span>{settings.store_name}</span>
          </div>
        </section>
      </div>

      {completedSale && (
        <div className="modal-backdrop receipt-print-root">
          <div className="modal">
            <Receipt
              sale={completedSale}
              template={settings}
              onClose={() => setCompletedSale(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
