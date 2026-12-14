import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CURRENCY } from '../money';
import type { Product } from '../types';

interface ProductFormProps {
  initial?: Product | null;
  onSubmit: (values: {
    name: string;
    sku: string;
    price: number;
    stock: number;
    category: string;
    low_stock_threshold: number;
  }) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
}

interface FieldErrors {
  name?: string;
  sku?: string;
  category?: string;
  price?: string;
  stock?: string;
  threshold?: string;
}

export default function ProductForm({
  initial,
  onSubmit,
  onCancel,
  submitLabel = 'Save Product',
}: ProductFormProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('General');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const [threshold, setThreshold] = useState('5');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(initial?.name ?? '');
    setSku(initial?.sku ?? '');
    setCategory(initial?.category ?? 'General');
    setPrice(initial ? String(initial.price) : '');
    setStock(initial ? String(initial.stock) : '0');
    setThreshold(initial ? String(initial.low_stock_threshold ?? 5) : '5');
    setError('');
    setFieldErrors({});
  }, [initial]);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    const trimmedName = name.trim();
    const trimmedSku = sku.trim();
    const trimmedCategory = category.trim();
    const priceNum = Number(price);
    const stockNum = Number(stock);
    const thresholdNum = Number(threshold);

    if (!trimmedName) next.name = 'Product name is required';
    else if (trimmedName.length < 2) next.name = 'Name must be at least 2 characters';

    if (!trimmedSku) next.sku = 'SKU is required';
    else if (!/^[A-Za-z0-9][A-Za-z0-9-_]*$/.test(trimmedSku)) {
      next.sku = 'Use letters, numbers, - or _ only';
    }

    if (!trimmedCategory) next.category = 'Category is required';

    if (price === '' || price === null) next.price = `Price in ${CURRENCY} is required`;
    else if (!Number.isFinite(priceNum)) next.price = 'Enter a valid price';
    else if (priceNum <= 0) next.price = `Price must be greater than ${CURRENCY} 0.00`;
    else if (priceNum > 9999999) next.price = 'Price is too high';

    if (stock === '' || stock === null) next.stock = 'Stock is required';
    else if (!Number.isInteger(stockNum) || stockNum < 0) {
      next.stock = 'Stock must be a whole number (0 or more)';
    }

    if (threshold === '' || threshold === null) next.threshold = 'Low stock alert is required';
    else if (!Number.isInteger(thresholdNum) || thresholdNum < 0) {
      next.threshold = 'Must be a whole number (0 or more)';
    }

    return next;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError('Please fix the highlighted fields');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        sku: sku.trim(),
        category: category.trim() || 'General',
        price: Number(price),
        stock: Number(stock),
        low_stock_threshold: Number(threshold),
      });
      if (!initial) {
        setName('');
        setSku('');
        setCategory('General');
        setPrice('');
        setStock('0');
        setThreshold('5');
        setFieldErrors({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="stack" onSubmit={handleSubmit} noValidate>
      {error && <div className="error-banner">{error}</div>}
      <div className="row wrap">
        <div className={`field ${fieldErrors.name ? 'has-error' : ''}`}>
          <label htmlFor="product-name">Name</label>
          <input
            id="product-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setFieldErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="e.g. Rice 1kg"
            aria-invalid={Boolean(fieldErrors.name)}
          />
          {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
        </div>
        <div className={`field ${fieldErrors.sku ? 'has-error' : ''}`}>
          <label htmlFor="product-sku">SKU</label>
          <input
            id="product-sku"
            value={sku}
            onChange={(e) => {
              setSku(e.target.value);
              setFieldErrors((prev) => ({ ...prev, sku: undefined }));
            }}
            placeholder="e.g. RICE-1KG"
            aria-invalid={Boolean(fieldErrors.sku)}
          />
          {fieldErrors.sku && <span className="field-error">{fieldErrors.sku}</span>}
        </div>
      </div>
      <div className="row wrap">
        <div className={`field ${fieldErrors.category ? 'has-error' : ''}`}>
          <label htmlFor="product-category">Category</label>
          <input
            id="product-category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setFieldErrors((prev) => ({ ...prev, category: undefined }));
            }}
            placeholder="General"
            aria-invalid={Boolean(fieldErrors.category)}
          />
          {fieldErrors.category && <span className="field-error">{fieldErrors.category}</span>}
        </div>
        <div className={`field ${fieldErrors.price ? 'has-error' : ''}`}>
          <label htmlFor="product-price">Price ({CURRENCY})</label>
          <div className="input-with-prefix">
            <span className="input-prefix">{CURRENCY}</span>
            <input
              id="product-price"
              type="number"
              min="0.01"
              step="0.01"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setFieldErrors((prev) => ({ ...prev, price: undefined }));
              }}
              placeholder="0.00"
              aria-invalid={Boolean(fieldErrors.price)}
            />
          </div>
          {fieldErrors.price && <span className="field-error">{fieldErrors.price}</span>}
        </div>
      </div>
      <div className="row wrap">
        <div className={`field ${fieldErrors.stock ? 'has-error' : ''}`}>
          <label htmlFor="product-stock">{initial ? 'Stock' : 'Opening Stock'}</label>
          <input
            id="product-stock"
            type="number"
            min="0"
            step="1"
            value={stock}
            onChange={(e) => {
              setStock(e.target.value);
              setFieldErrors((prev) => ({ ...prev, stock: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.stock)}
          />
          {fieldErrors.stock && <span className="field-error">{fieldErrors.stock}</span>}
        </div>
        <div className={`field ${fieldErrors.threshold ? 'has-error' : ''}`}>
          <label htmlFor="product-threshold">Low stock alert at</label>
          <input
            id="product-threshold"
            type="number"
            min="0"
            step="1"
            value={threshold}
            onChange={(e) => {
              setThreshold(e.target.value);
              setFieldErrors((prev) => ({ ...prev, threshold: undefined }));
            }}
            aria-invalid={Boolean(fieldErrors.threshold)}
          />
          {fieldErrors.threshold && <span className="field-error">{fieldErrors.threshold}</span>}
        </div>
      </div>
      <div className="row wrap">
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button className="btn" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
