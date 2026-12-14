import * as XLSX from 'xlsx-js-style';

export const PRODUCT_IMPORT_HEADERS = [
  'name',
  'sku',
  'category',
  'price',
  'stock',
  'low_stock_threshold',
] as const;

const TEMPLATE_HEADERS = [
  'Name',
  'SKU',
  'Category',
  'Price',
  'Stock',
  'Low Stock Threshold',
] as const;

export interface ImportProductRow {
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  low_stock_threshold: number;
}

type CellStyle = {
  font?: {
    bold?: boolean;
    color?: { rgb: string };
    name?: string;
    sz?: number;
  };
  fill?: {
    patternType?: 'solid';
    fgColor?: { rgb: string };
  };
  alignment?: {
    horizontal?: 'left' | 'center' | 'right';
    vertical?: 'center';
    wrapText?: boolean;
  };
  border?: {
    top?: { style: string; color: { rgb: string } };
    bottom?: { style: string; color: { rgb: string } };
    left?: { style: string; color: { rgb: string } };
    right?: { style: string; color: { rgb: string } };
  };
  numFmt?: string;
};

const BORDER = {
  style: 'thin',
  color: { rgb: 'CBD5E1' },
};

const thinBorder = {
  top: BORDER,
  bottom: BORDER,
  left: BORDER,
  right: BORDER,
};

const headerStyle: CellStyle = {
  font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Calibri', sz: 11 },
  fill: { patternType: 'solid', fgColor: { rgb: '0F766E' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: thinBorder,
};

const bodyStyleLeft: CellStyle = {
  font: { name: 'Calibri', sz: 11, color: { rgb: '0F172A' } },
  fill: { patternType: 'solid', fgColor: { rgb: 'FFFFFF' } },
  alignment: { horizontal: 'left', vertical: 'center' },
  border: thinBorder,
};

const bodyStyleAltLeft: CellStyle = {
  ...bodyStyleLeft,
  fill: { patternType: 'solid', fgColor: { rgb: 'F0FDFA' } },
};

const bodyStyleRight: CellStyle = {
  ...bodyStyleLeft,
  alignment: { horizontal: 'right', vertical: 'center' },
};

const bodyStyleAltRight: CellStyle = {
  ...bodyStyleRight,
  fill: { patternType: 'solid', fgColor: { rgb: 'F0FDFA' } },
};

const emptyRows = 18;

function normalizeHeader(value: unknown) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function applyCell(
  sheet: XLSX.WorkSheet,
  address: string,
  value: string | number,
  style: CellStyle,
  numFmt?: string
) {
  sheet[address] = {
    v: value,
    t: typeof value === 'number' ? 'n' : 's',
    s: numFmt ? { ...style, numFmt } : style,
  };
}

export function downloadProductTemplate() {
  const samples: Array<Record<(typeof PRODUCT_IMPORT_HEADERS)[number], string | number>> = [
    {
      name: 'Rice 1kg',
      sku: 'RICE-1KG',
      category: 'Grocery',
      price: 120,
      stock: 50,
      low_stock_threshold: 5,
    },
    {
      name: 'Soap Bar',
      sku: 'SOAP-01',
      category: 'General',
      price: 45.5,
      stock: 20,
      low_stock_threshold: 5,
    },
  ];

  const totalRows = 1 + samples.length + emptyRows;
  const range = {
    s: { r: 0, c: 0 },
    e: { r: totalRows - 1, c: TEMPLATE_HEADERS.length - 1 },
  };

  const sheet: XLSX.WorkSheet = {
    '!ref': XLSX.utils.encode_range(range),
    '!cols': [
      { wch: 24 },
      { wch: 14 },
      { wch: 14 },
      { wch: 12 },
      { wch: 10 },
      { wch: 20 },
    ],
    '!rows': [{ hpt: 24 }, ...Array.from({ length: totalRows - 1 }, () => ({ hpt: 20 }))],
    '!autofilter': {
      ref: XLSX.utils.encode_range({
        s: { r: 0, c: 0 },
        e: { r: samples.length, c: TEMPLATE_HEADERS.length - 1 },
      }),
    },
  };

  TEMPLATE_HEADERS.forEach((label, col) => {
    applyCell(sheet, XLSX.utils.encode_cell({ r: 0, c: col }), label, headerStyle);
  });

  samples.forEach((row, index) => {
    const r = index + 1;
    const alt = index % 2 === 1;
    const left = alt ? bodyStyleAltLeft : bodyStyleLeft;
    const right = alt ? bodyStyleAltRight : bodyStyleRight;

    applyCell(sheet, XLSX.utils.encode_cell({ r, c: 0 }), row.name, left);
    applyCell(sheet, XLSX.utils.encode_cell({ r, c: 1 }), row.sku, left);
    applyCell(sheet, XLSX.utils.encode_cell({ r, c: 2 }), row.category, left);
    applyCell(sheet, XLSX.utils.encode_cell({ r, c: 3 }), row.price, right, '0.00');
    applyCell(sheet, XLSX.utils.encode_cell({ r, c: 4 }), row.stock, right, '0');
    applyCell(sheet, XLSX.utils.encode_cell({ r, c: 5 }), row.low_stock_threshold, right, '0');
  });

  for (let r = samples.length + 1; r < totalRows; r += 1) {
    const alt = r % 2 === 0;
    const left = alt ? bodyStyleAltLeft : bodyStyleLeft;
    const right = alt ? bodyStyleAltRight : bodyStyleRight;
    for (let c = 0; c < TEMPLATE_HEADERS.length; c += 1) {
      const style = c >= 3 ? right : left;
      applyCell(sheet, XLSX.utils.encode_cell({ r, c }), '', style);
    }
  }

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Products');
  if (!book.Workbook) book.Workbook = {};
  if (!book.Workbook.Views) book.Workbook.Views = [{}];
  book.Workbook.Views[0].RTL = false;
  sheet['!freeze'] = { xSplit: 0, ySplit: 1, topLeftCell: 'A2', activePane: 'bottomLeft', state: 'frozen' };

  XLSX.writeFile(book, 'pos-product-import-template.xlsx');
}

export async function parseProductImportFile(file: File): Promise<ImportProductRow[]> {
  const buffer = await file.arrayBuffer();
  const book = XLSX.read(buffer, { type: 'array' });
  const firstSheet = book.SheetNames[0];
  if (!firstSheet) throw new Error('Excel file has no sheets');

  const sheet = book.Sheets[firstSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: true,
  });

  const productRows = rawRows.filter((row) => {
    const values = Object.values(row).map((value) => String(value ?? '').trim());
    return values.some((value) => value !== '');
  });

  if (productRows.length === 0) {
    throw new Error('Excel file has no product rows');
  }

  return productRows.map((row) => {
    const normalized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) {
      normalized[normalizeHeader(key)] = value;
    }

    return {
      name: String(normalized.name ?? '').trim(),
      sku: String(normalized.sku ?? '').trim(),
      category: String(normalized.category ?? 'General').trim() || 'General',
      price: Number(normalized.price),
      stock:
        normalized.stock === '' || normalized.stock === undefined || normalized.stock === null
          ? 0
          : Number(normalized.stock),
      low_stock_threshold:
        normalized.low_stock_threshold === '' ||
        normalized.low_stock_threshold === undefined ||
        normalized.low_stock_threshold === null
          ? 5
          : Number(normalized.low_stock_threshold),
    };
  });
}
