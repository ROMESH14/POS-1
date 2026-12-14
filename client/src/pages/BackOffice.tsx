import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import Dashboard from './Dashboard';
import Products from './Products';
import DailySales from './DailySales';
import BillTemplate from './BillTemplate';
import SettingsPage from './Settings';
import Staff from './Staff';

export default function BackOffice() {
  return (
    <div className="page">
      <div className="tabs no-print">
        <NavLink
          to="/back-office"
          end
          className={({ isActive }) => (isActive ? 'tab-link active' : 'tab-link')}
        >
          Dashboard
        </NavLink>
        <NavLink
          to="/back-office/products"
          className={({ isActive }) => (isActive ? 'tab-link active' : 'tab-link')}
        >
          Products & Stock
        </NavLink>
        <NavLink
          to="/back-office/sales"
          className={({ isActive }) => (isActive ? 'tab-link active' : 'tab-link')}
        >
          Sales
        </NavLink>
        <NavLink
          to="/back-office/bill-template"
          className={({ isActive }) => (isActive ? 'tab-link active' : 'tab-link')}
        >
          Bill Template
        </NavLink>
        <NavLink
          to="/back-office/staff"
          className={({ isActive }) => (isActive ? 'tab-link active' : 'tab-link')}
        >
          Staff
        </NavLink>
        <NavLink
          to="/back-office/settings"
          className={({ isActive }) => (isActive ? 'tab-link active' : 'tab-link')}
        >
          Settings
        </NavLink>
      </div>

      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="sales" element={<DailySales />} />
        <Route path="bill-template" element={<BillTemplate />} />
        <Route path="staff" element={<Staff />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/back-office" replace />} />
      </Routes>
    </div>
  );
}
