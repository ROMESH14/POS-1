import { useEffect, useMemo, useState } from 'react';
import { getDailySales, getSettings, voidSale } from '../api';
import Pagination, { paginateItems } from '../components/Pagination';
import PeriodTabs from '../components/PeriodTabs';
import Receipt from '../components/Receipt';
import type { DailySalesReport, Sale, SalesPeriod, StoreSettings } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { formatMoney } from '../money';

const PAGE_SIZE = 8;

function todayLocal() {
  return new Date().toLocaleDateString('en-CA');
}

export default function DailySales() {
  const [period, setPeriod] = useState<SalesPeriod>('day');
  const [date, setDate] = useState(todayLocal());
  const [report, setReport] = useState<DailySalesReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);
  const [reprintSale, setReprintSale] = useState<Sale | null>(null);
  const [voidTarget, setVoidTarget] = useState<Sale | null>(null);
  const [voidReason, setVoidReason] = useState('Customer return / mistake');
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [page, setPage] = useState(1);

  async function load(selectedDate = date, selectedPeriod = period) {
    setLoading(true);
    try {
      const [data, storeSettings] = await Promise.all([
        getDailySales(selectedDate, selectedPeriod),
        getSettings(),
      ]);
      setReport(data);
      setSettings({ ...DEFAULT_SETTINGS, ...storeSettings });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales');
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setPage(1);
    void load(date, period);
  }, [date, period]);

  const sales = report?.sales ?? [];
  const paged = useMemo(() => paginateItems(sales, page, PAGE_SIZE), [sales, page]);

  useEffect(() => {
    if (page !== paged.page) setPage(paged.page);
  }, [page, paged.page]);

  async function handleVoid() {
    if (!voidTarget) return;
    try {
      await voidSale(voidTarget.id, voidReason);
      setVoidTarget(null);
      setMessage(`Sale #${voidTarget.id} voided and stock restored`);
      await load(date, period);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to void sale');
    }
  }

  return (
    <div className="stack">
      <section className="panel stack">
        <div className="row wrap" style={{ justifyContent: 'space-between' }}>
          <h2 className="panel-title" style={{ margin: 0 }}>
            Sales Report
          </h2>
          {period !== 'all' && (
            <div className="field" style={{ maxWidth: 220 }}>
              <label htmlFor="sales-date">
                {period === 'day' ? 'Date' : period === 'week' ? 'Week of' : 'Month of'}
              </label>
              <input
                id="sales-date"
                type={period === 'month' ? 'month' : 'date'}
                value={period === 'month' ? date.slice(0, 7) : date}
                onChange={(e) => {
                  const value = e.target.value;
                  if (period === 'month') setDate(`${value}-01`);
                  else setDate(value);
                }}
              />
            </div>
          )}
        </div>

        <PeriodTabs value={period} onChange={setPeriod} />
        {report?.label && (
          <p className="muted" style={{ margin: 0 }}>
            Period: <strong>{report.label}</strong>
          </p>
        )}

        {error && <div className="error-banner">{error}</div>}
        {message && <div className="success-banner">{message}</div>}

        <div className="stats">
          <div className="stat-card">
            <div className="label">Completed Sales</div>
            <div className="value">{report?.sale_count ?? 0}</div>
          </div>
          <div className="stat-card">
            <div className="label">Revenue</div>
            <div className="value">{formatMoney(report?.revenue_total ?? 0)}</div>
          </div>
          <div className="stat-card">
            <div className="label">Voided</div>
            <div className="value">{report?.voided_count ?? 0}</div>
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading…</p>
        ) : !report || report.sales.length === 0 ? (
          <p className="muted">No sales for this period.</p>
        ) : (
          <div className="stack">
            {paged.slice.map((sale) => {
              const open = expanded === sale.id;
              const isVoided = sale.status === 'voided';
              return (
                <div key={sale.id} className={`sale-card ${isVoided ? 'voided' : ''}`}>
                  <div className="sale-meta">
                    <div>
                      <strong>Sale #{sale.id}</strong>{' '}
                      <span className={`badge ${isVoided ? 'badge-void' : 'badge-ok'}`}>
                        {sale.status}
                      </span>
                      <div className="muted">{sale.created_at}</div>
                      <div className="muted">
                        {sale.cashier_name || 'Cashier'} · {sale.payment_method}
                      </div>
                      {isVoided && sale.void_reason && (
                        <div className="muted">Void reason: {sale.void_reason}</div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong>{formatMoney(sale.total)}</strong>
                      <div className="muted">{sale.items.length} item(s)</div>
                    </div>
                  </div>
                  <div className="row wrap">
                    <button
                      className="btn btn-sm"
                      type="button"
                      onClick={() => setExpanded(open ? null : sale.id)}
                    >
                      {open ? 'Hide Items' : 'View Items'}
                    </button>
                    <button
                      className="btn btn-primary btn-sm"
                      type="button"
                      onClick={() => setReprintSale(sale)}
                    >
                      Reprint Receipt
                    </button>
                    {!isVoided && (
                      <button
                        className="btn btn-danger btn-sm"
                        type="button"
                        onClick={() => {
                          setVoidTarget(sale);
                          setVoidReason('Customer return / mistake');
                        }}
                      >
                        Void Sale
                      </button>
                    )}
                  </div>
                  {open && (
                    <table className="data-table" style={{ marginTop: '0.75rem' }}>
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Qty</th>
                          <th>Price</th>
                          <th>Line</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sale.items.map((item) => (
                          <tr key={item.id}>
                            <td>{item.name_at_sale}</td>
                            <td>{item.qty}</td>
                            <td>{formatMoney(item.price_at_sale)}</td>
                            <td>{formatMoney(item.line_total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
            <Pagination
              page={paged.page}
              pageSize={PAGE_SIZE}
              total={sales.length}
              onChange={setPage}
            />
          </div>
        )}
      </section>

      {reprintSale && (
        <div className="modal-backdrop receipt-print-root">
          <div className="modal">
            <Receipt
              sale={reprintSale}
              template={settings}
              onClose={() => setReprintSale(null)}
            />
          </div>
        </div>
      )}

      {voidTarget && (
        <div className="modal-backdrop no-print">
          <div className="modal stack">
            <h3 style={{ margin: 0 }}>Void Sale #{voidTarget.id}?</h3>
            <p className="muted" style={{ margin: 0 }}>
              This restores stock and removes the sale from revenue totals.
            </p>
            <div className="field">
              <label htmlFor="void-reason">Reason</label>
              <input
                id="void-reason"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
              />
            </div>
            <div className="row wrap">
              <button className="btn btn-danger" type="button" onClick={() => void handleVoid()}>
                Confirm Void
              </button>
              <button className="btn" type="button" onClick={() => setVoidTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
