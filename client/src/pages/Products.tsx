import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  adjustStock,
  createProduct,
  deleteProduct,
  getProducts,
  importProducts,
  updateProduct,
} from '../api';
import Pagination, { paginateItems } from '../components/Pagination';
import ProductForm from '../components/ProductForm';
import { formatMoney } from '../money';
import { downloadProductTemplate, parseProductImportFile } from '../productImport';
import type { Product } from '../types';

const PAGE_SIZE = 10;

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [stockTarget, setStockTarget] = useState<Product | null>(null);
  const [stockDelta, setStockDelta] = useState('1');
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const importInputRef = useRef<HTMLInputElement>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await getProducts(filter);
      setProducts(data);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setPage(1);
      void load();
    }, 200);
    return () => window.clearTimeout(handle);
  }, [filter]);

  const paged = useMemo(
    () => paginateItems(products, page, PAGE_SIZE),
    [products, page]
  );

  useEffect(() => {
    if (page !== paged.page) setPage(paged.page);
  }, [page, paged.page]);

  async function handleCreate(values: {
    name: string;
    sku: string;
    price: number;
    stock: number;
    category: string;
    low_stock_threshold: number;
  }) {
    await createProduct(values);
    setMessage('Product added');
    await load();
  }

  async function handleUpdate(values: {
    name: string;
    sku: string;
    price: number;
    stock: number;
    category: string;
    low_stock_threshold: number;
  }) {
    if (!editing) return;
    await updateProduct(editing.id, values);
    setEditing(null);
    setMessage('Product updated');
    await load();
  }

  async function handleAddStock() {
    if (!stockTarget) return;
    const delta = Number(stockDelta);
    if (!Number.isInteger(delta) || delta === 0) {
      setError('Enter a non-zero whole number for stock change');
      return;
    }
    try {
      await adjustStock(stockTarget.id, delta);
      setStockTarget(null);
      setStockDelta('1');
      setMessage(`Stock updated for ${stockTarget.name}`);
      setError('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to adjust stock');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await deleteProduct(deleteTarget.id);
      if (editing?.id === deleteTarget.id) setEditing(null);
      setMessage(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  }

  async function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImporting(true);
    setError('');
    setMessage('');
    try {
      const rows = await parseProductImportFile(file);
      const result = await importProducts(rows);
      const parts = [
        `${result.created} created`,
        `${result.updated} updated`,
      ];
      if (result.skipped) parts.push(`${result.skipped} skipped`);
      if (result.error_count) parts.push(`${result.error_count} row errors`);
      setMessage(`Import finished (${file.name}): ${parts.join(', ')}`);
      if (result.errors.length) {
        setError(result.errors.slice(0, 5).join(' · '));
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import Excel file');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2 className="panel-title">{editing ? `Edit: ${editing.name}` : 'Add Product'}</h2>
        <ProductForm
          key={editing ? `edit-${editing.id}` : 'create'}
          initial={editing}
          onSubmit={editing ? handleUpdate : handleCreate}
          onCancel={editing ? () => setEditing(null) : undefined}
          submitLabel={editing ? 'Update Product' : 'Add Product'}
        />
      </section>

      <section className="panel stack">
        <div className="inventory-toolbar">
          <h2 className="panel-title inventory-toolbar-title">Inventory</h2>
          <div className="inventory-toolbar-actions">
            <button
              className="btn btn-ghost btn-sm"
              type="button"
              onClick={() => downloadProductTemplate()}
            >
              Download Excel Template
            </button>
            <button
              className="btn btn-primary btn-sm"
              type="button"
              disabled={importing}
              onClick={() => importInputRef.current?.click()}
            >
              {importing ? 'Importing…' : 'Import Excel'}
            </button>
            <input
              className="search-input inventory-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter products…"
            />
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => void load()}>
              Refresh
            </button>
          </div>
          <input
            ref={importInputRef}
            className="inventory-file-input"
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            onChange={(e) => void handleImportFile(e)}
          />
        </div>

        {message && <div className="success-banner">{message}</div>}
        {error && <div className="error-banner">{error}</div>}
        {loading ? (
          <p className="muted">Loading…</p>
        ) : products.length === 0 ? (
          <p className="muted">No products yet. Add your first item above, or import from Excel.</p>
        ) : (
          <div className="stack">
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>SKU</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.slice.map((product) => (
                  <tr
                    key={product.id}
                    className={product.stock <= product.low_stock_threshold ? 'low-stock' : undefined}
                  >
                    <td>
                      <strong>{product.name}</strong>
                    </td>
                    <td>{product.sku}</td>
                    <td>{product.category || 'General'}</td>
                    <td>{formatMoney(product.price)}</td>
                    <td>
                      {product.stock}
                      {product.stock <= product.low_stock_threshold && (
                        <span className="muted" style={{ marginLeft: '0.4rem' }}>
                          low
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="row wrap">
                        <button
                          className="btn btn-sm"
                          type="button"
                          onClick={() => {
                            setEditing(product);
                            setMessage('');
                            setError('');
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-primary btn-sm"
                          type="button"
                          onClick={() => {
                            setStockTarget(product);
                            setStockDelta('1');
                            setMessage('');
                            setError('');
                          }}
                        >
                          Add Stock
                        </button>
                        <button
                          className="btn btn-danger btn-sm"
                          type="button"
                          onClick={() => {
                            setDeleteTarget(product);
                            setMessage('');
                            setError('');
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={paged.page}
            pageSize={PAGE_SIZE}
            total={products.length}
            onChange={setPage}
          />
          </div>
        )}
      </section>

      {stockTarget && (
        <div className="modal-backdrop no-print">
          <div className="modal stack">
            <h3 style={{ margin: 0 }}>Add Stock — {stockTarget.name}</h3>
            <p className="muted" style={{ margin: 0 }}>
              Current stock: {stockTarget.stock}
            </p>
            <div className="field">
              <label htmlFor="stock-delta">Amount to add (use negative to reduce)</label>
              <input
                id="stock-delta"
                type="number"
                step="1"
                value={stockDelta}
                onChange={(e) => setStockDelta(e.target.value)}
                autoFocus
              />
            </div>
            <div className="row wrap">
              <button className="btn btn-primary" type="button" onClick={() => void handleAddStock()}>
                Save Stock
              </button>
              <button className="btn" type="button" onClick={() => setStockTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop no-print">
          <div className="modal stack">
            <h3 style={{ margin: 0 }}>Delete product?</h3>
            <p className="muted" style={{ margin: 0 }}>
              Remove <strong>{deleteTarget.name}</strong> ({deleteTarget.sku}) from inventory.
              Old sales receipts keep the item name.
            </p>
            <div className="row wrap">
              <button
                className="btn btn-danger"
                type="button"
                disabled={deleting}
                onClick={() => void handleDelete()}
              >
                {deleting ? 'Deleting…' : 'Delete Product'}
              </button>
              <button className="btn" type="button" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
