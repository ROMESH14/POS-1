import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { getSettings, updateSettings } from '../api';
import Receipt from '../components/Receipt';
import { PAPER_TYPES, THERMAL_WIDTHS, paperWidthMm } from '../paper';
import type { PaperType, PaperWidth, Sale, StoreSettings } from '../types';
import { DEFAULT_SETTINGS } from '../types';

const SAMPLE_SALE: Sale = {
  id: 1001,
  created_at: new Date().toLocaleString(),
  subtotal: 165.5,
  discount: 0,
  total: 165.5,
  paid: 200,
  change_due: 34.5,
  payment_method: 'cash',
  status: 'completed',
  cashier_name: 'Cashier',
  items: [
    {
      id: 1,
      sale_id: 1001,
      product_id: 1,
      name_at_sale: 'Soap Bar',
      price_at_sale: 45.5,
      qty: 1,
      line_total: 45.5,
    },
    {
      id: 2,
      sale_id: 1001,
      product_id: 2,
      name_at_sale: 'Rice 1kg',
      price_at_sale: 120,
      qty: 1,
      line_total: 120,
    },
  ],
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
}

export default function BillTemplate() {
  const [form, setForm] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    getSettings()
      .then((data) => setForm({ ...DEFAULT_SETTINGS, ...data }))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load template'))
      .finally(() => setLoading(false));
  }, []);

  const previewTemplate = useMemo(() => form, [form]);

  function updateField<K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file (PNG, JPG, or WebP)');
      return;
    }
    if (file.size > 500 * 1024) {
      setError('Logo must be under 500KB');
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      updateField('logo_data', dataUrl);
      setError('');
      setMessage('Logo ready — click Save Template to keep it');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load logo');
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const saved = await updateSettings(form);
      setForm({ ...DEFAULT_SETTINGS, ...saved });
      setMessage('Bill template saved. New receipts will use this design.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save template');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="muted">Loading bill template…</p>;

  return (
    <div className="bill-template-grid">
      <section className="panel">
        <h2 className="panel-title">Edit Bill Template</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Change store details and logo shown on POS receipts.
        </p>

        {error && <div className="error-banner">{error}</div>}
        {message && <div className="success-banner">{message}</div>}

        <form className="stack" onSubmit={handleSave}>
          <div className="field">
            <label>Store logo</label>
            <div className="logo-upload-box">
              {form.logo_data ? (
                <img src={form.logo_data} alt="Logo preview" className="logo-preview" />
              ) : (
                <div className="logo-placeholder">No logo yet</div>
              )}
              <div className="row wrap">
                <label className="btn btn-primary btn-sm" style={{ display: 'inline-block' }}>
                  Upload Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => void handleLogo(e)}
                    hidden
                  />
                </label>
                {form.logo_data && (
                  <button
                    className="btn btn-danger btn-sm"
                    type="button"
                    onClick={() => updateField('logo_data', '')}
                  >
                    Remove Logo
                  </button>
                )}
              </div>
              <span className="muted" style={{ fontSize: '0.82rem' }}>
                PNG/JPG/WebP under 500KB works best for thermal printers.
              </span>
            </div>
          </div>

          <div className="field">
            <label htmlFor="tpl-store-name">Store name</label>
            <input
              id="tpl-store-name"
              value={form.store_name}
              onChange={(e) => updateField('store_name', e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="tpl-header">Header / tagline</label>
            <input
              id="tpl-header"
              value={form.receipt_header}
              onChange={(e) => updateField('receipt_header', e.target.value)}
              placeholder="e.g. Fresh groceries every day"
            />
          </div>

          <div className="field">
            <label htmlFor="tpl-address">Address</label>
            <input
              id="tpl-address"
              value={form.store_address}
              onChange={(e) => updateField('store_address', e.target.value)}
              placeholder="Street, city"
            />
          </div>

          <div className="field">
            <label htmlFor="tpl-phone">Phone</label>
            <input
              id="tpl-phone"
              value={form.store_phone}
              onChange={(e) => updateField('store_phone', e.target.value)}
              placeholder="e.g. 077 123 4567"
            />
          </div>

          <div className="field">
            <label htmlFor="tpl-footer">Footer message</label>
            <input
              id="tpl-footer"
              value={form.receipt_footer}
              onChange={(e) => updateField('receipt_footer', e.target.value)}
              placeholder="Thank you!"
            />
          </div>

          <div className="paper-settings-box">
            <h3 className="panel-title" style={{ margin: 0, fontSize: '1rem' }}>
              Paper
            </h3>
            <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
              {form.paper_type === 'thermal'
                ? 'Thermal roll receipts have no fixed page height. Choose roll width for the bill.'
                : 'A4 sheet uses a wider layout for standard printers.'}
            </p>
            <div className="row wrap">
              <div className="field">
                <label htmlFor="tpl-paper-type">Paper</label>
                <select
                  id="tpl-paper-type"
                  value={form.paper_type}
                  onChange={(e) => {
                    const next = e.target.value as PaperType;
                    updateField('paper_type', next);
                    if (next === 'a4') updateField('paper_width', '210');
                    else if (form.paper_width === '210') updateField('paper_width', '80');
                  }}
                >
                  {PAPER_TYPES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              {form.paper_type === 'thermal' ? (
                <div className="field">
                  <label htmlFor="tpl-paper-width">Roll width</label>
                  <select
                    id="tpl-paper-width"
                    value={form.paper_width}
                    onChange={(e) => updateField('paper_width', e.target.value as PaperWidth)}
                  >
                    {THERMAL_WIDTHS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="field">
                  <label>Page size</label>
                  <input value="A4 (210 mm printable width)" disabled />
                </div>
              )}
            </div>
            <p className="muted" style={{ margin: 0, fontSize: '0.82rem' }}>
              Active bill size: <strong>{paperWidthMm(form)} mm</strong> wide
              {form.paper_type === 'thermal' ? ' · height is continuous' : ''}
            </p>
          </div>

          <label className="row" style={{ gap: '0.55rem' }}>
            <input
              type="checkbox"
              checked={form.show_cashier}
              onChange={(e) => updateField('show_cashier', e.target.checked)}
            />
            <span>Show cashier name on receipt</span>
          </label>

          <button className="btn btn-accent" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save Template'}
          </button>
        </form>
      </section>

      <section className="panel stack">
        <h2 className="panel-title" style={{ margin: 0 }}>
          Live Preview
        </h2>
        <p className="muted" style={{ margin: 0 }}>
          Sample bill at {paperWidthMm(previewTemplate)} mm
          {previewTemplate.paper_type === 'thermal' ? ' thermal width' : ' A4 width'}.
        </p>
        <div className="bill-preview-frame">
          <Receipt sale={SAMPLE_SALE} template={previewTemplate} showActions={false} />
        </div>
      </section>
    </div>
  );
}
