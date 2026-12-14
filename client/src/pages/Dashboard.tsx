import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard } from '../api';
import PeriodTabs from '../components/PeriodTabs';
import { formatMoney } from '../money';
import type { DashboardData, SalesPeriod } from '../types';

function todayLocal() {
  return new Date().toLocaleDateString('en-CA');
}

export default function Dashboard() {
  const [period, setPeriod] = useState<SalesPeriod>('day');
  const [date, setDate] = useState(todayLocal());
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getDashboard(date, period)
      .then((result) => {
        setData(result);
        setError('');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, [date, period]);

  return (
    <div className="stack">
      <section className="panel stack">
        <div className="row wrap" style={{ justifyContent: 'space-between' }}>
          <div>
            <h2 className="panel-title" style={{ marginBottom: '0.2rem' }}>
              Store Dashboard
            </h2>
            <p className="muted" style={{ margin: 0 }}>
              Sales snapshot by day, week, month, or all time.
            </p>
          </div>
          {period !== 'all' && (
            <div className="field" style={{ maxWidth: 220 }}>
              <label htmlFor="dash-date">
                {period === 'day' ? 'Date' : period === 'week' ? 'Week of' : 'Month of'}
              </label>
              <input
                id="dash-date"
                type={period === 'month' ? 'month' : 'date'}
                value={period === 'month' ? date.slice(0, 7) : date}
                onChange={(e) => {
                  const value = e.target.value;
                  if (period === 'month') {
                    setDate(`${value}-01`);
                  } else {
                    setDate(value);
                  }
                }}
              />
            </div>
          )}
        </div>

        <PeriodTabs value={period} onChange={setPeriod} />
        {data?.label && (
          <p className="muted" style={{ margin: 0 }}>
            Period: <strong>{data.label}</strong>
          </p>
        )}

        {error && <div className="error-banner">{error}</div>}

        <div className="stats">
          <div className="stat-card">
            <div className="label">Sales</div>
            <div className="value">{data?.sale_count ?? 0}</div>
          </div>
          <div className="stat-card">
            <div className="label">Revenue</div>
            <div className="value">{formatMoney(data?.revenue ?? 0)}</div>
          </div>
          <div className="stat-card">
            <div className="label">Cash</div>
            <div className="value">{formatMoney(data?.cash_total ?? 0)}</div>
          </div>
          <div className="stat-card">
            <div className="label">Card</div>
            <div className="value">{formatMoney(data?.card_total ?? 0)}</div>
          </div>
          <div className="stat-card">
            <div className="label">Products</div>
            <div className="value">{data?.product_count ?? 0}</div>
          </div>
          <div className="stat-card">
            <div className="label">Low Stock</div>
            <div className="value">{data?.low_stock_count ?? 0}</div>
          </div>
        </div>
      </section>

      {loading ? (
        <p className="muted">Loading dashboard…</p>
      ) : (
        <div className="dash-grid">
          <section className="panel stack">
            <div className="row wrap" style={{ justifyContent: 'space-between' }}>
              <h3 className="panel-title" style={{ margin: 0 }}>
                Low Stock Alerts
              </h3>
              <Link className="btn btn-sm" to="/back-office/products">
                Manage Stock
              </Link>
            </div>
            {!data?.low_stock.length ? (
              <p className="muted">All stock looks healthy.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Stock</th>
                    <th>Alert at</th>
                  </tr>
                </thead>
                <tbody>
                  {data.low_stock.map((p) => (
                    <tr key={p.id} className="low-stock">
                      <td>
                        <strong>{p.name}</strong>
                        <div className="muted" style={{ fontSize: '0.8rem' }}>
                          {p.sku}
                        </div>
                      </td>
                      <td>{p.stock}</td>
                      <td>{p.low_stock_threshold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="panel stack">
            <h3 className="panel-title" style={{ margin: 0 }}>
              Top Sellers
            </h3>
            {!data?.top_products.length ? (
              <p className="muted">No sales for this period.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.top_products.map((p) => (
                    <tr key={p.name}>
                      <td>{p.name}</td>
                      <td>{p.qty_sold}</td>
                      <td>{formatMoney(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {period !== 'day' && (
            <section className="panel stack" style={{ gridColumn: '1 / -1' }}>
              <h3 className="panel-title" style={{ margin: 0 }}>
                Sales by Day
              </h3>
              {!data?.period_breakdown?.length ? (
                <p className="muted">No daily breakdown for this period.</p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Sales</th>
                      <th>Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.period_breakdown.map((row) => (
                      <tr key={row.day}>
                        <td>{row.day}</td>
                        <td>{row.sale_count}</td>
                        <td>{formatMoney(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          <section className="panel stack" style={{ gridColumn: '1 / -1' }}>
            <div className="row wrap" style={{ justifyContent: 'space-between' }}>
              <h3 className="panel-title" style={{ margin: 0 }}>
                Recent Sales
              </h3>
              <Link className="btn btn-sm" to="/back-office/sales">
                Open Sales Report
              </Link>
            </div>
            {!data?.recent_sales.length ? (
              <p className="muted">No sales yet.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Sale</th>
                    <th>Time</th>
                    <th>Cashier</th>
                    <th>Pay</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent_sales.map((sale) => (
                    <tr key={sale.id} className={sale.status === 'voided' ? 'voided' : undefined}>
                      <td>#{sale.id}</td>
                      <td>{sale.created_at}</td>
                      <td>{sale.cashier_name || '—'}</td>
                      <td>
                        <span
                          className={`badge ${sale.payment_method === 'card' ? 'badge-card' : 'badge-cash'}`}
                        >
                          {sale.payment_method}
                        </span>
                      </td>
                      <td>{formatMoney(sale.total)}</td>
                      <td>
                        <span className={`badge ${sale.status === 'voided' ? 'badge-void' : 'badge-ok'}`}>
                          {sale.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
