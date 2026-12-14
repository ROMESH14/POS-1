export type UserRole = 'manager' | 'cashier';

export interface User {
  id: number;
  username: string;
  display_name: string;
  role: UserRole;
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  low_stock_threshold: number;
  created_at: string;
}

export interface CartLine {
  product_id: number;
  name: string;
  price: number;
  stock: number;
  qty: number;
}

export interface SaleItem {
  id: number;
  sale_id: number;
  product_id: number | null;
  name_at_sale: string;
  price_at_sale: number;
  qty: number;
  line_total: number;
}

export interface Sale {
  id: number;
  created_at: string;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  change_due: number;
  payment_method: string;
  status: 'completed' | 'voided';
  cashier_id?: number | null;
  cashier_name?: string | null;
  voided_at?: string | null;
  void_reason?: string | null;
  items: SaleItem[];
}

export type SalesPeriod = 'day' | 'week' | 'month' | 'all';

export interface DailySalesReport {
  period?: SalesPeriod;
  date: string;
  from?: string | null;
  to?: string | null;
  label?: string;
  sale_count: number;
  voided_count?: number;
  revenue_total: number;
  sales: Sale[];
}

export interface CreateSalePayload {
  items: Array<{ product_id: number; qty: number }>;
  paid: number;
  discount?: number;
  payment_method?: 'cash' | 'card';
}

export type PaperType = 'thermal' | 'a4';
export type PaperWidth = '58' | '72' | '80' | '210';

export interface StoreSettings {
  store_name: string;
  store_address: string;
  store_phone: string;
  receipt_header: string;
  receipt_footer: string;
  logo_data: string;
  show_cashier: boolean;
  paper_type: PaperType;
  paper_width: PaperWidth;
}

export const DEFAULT_SETTINGS: StoreSettings = {
  store_name: 'Small Store',
  store_address: '',
  store_phone: '',
  receipt_header: '',
  receipt_footer: 'Thank you for shopping with us!',
  logo_data: '',
  show_cashier: true,
  paper_type: 'thermal',
  paper_width: '80',
};

export interface DashboardData {
  period: SalesPeriod;
  date: string;
  from: string | null;
  to: string | null;
  label: string;
  sale_count: number;
  revenue: number;
  cash_total: number;
  card_total: number;
  product_count: number;
  low_stock_count: number;
  low_stock: Product[];
  top_products: Array<{ name: string; qty_sold: number; revenue: number }>;
  recent_sales: Array<{
    id: number;
    created_at: string;
    total: number;
    payment_method: string;
    cashier_name: string | null;
    status: string;
  }>;
  period_breakdown: Array<{
    day: string;
    sale_count: number;
    revenue: number;
  }>;
}
