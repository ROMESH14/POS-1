import type { ReactNode } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import AppFooter from './components/AppFooter';
import ThemeToggle from './components/ThemeToggle';
import UserMenu from './components/UserMenu';
import Login from './pages/Login';
import Pos from './pages/Pos';
import BackOffice from './pages/BackOffice';

function Protected({ children, managerOnly = false }: { children: ReactNode; managerOnly?: boolean }) {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading-screen">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (managerOnly && user.role !== 'manager') return <Navigate to="/" replace />;

  return children;
}

export default function App() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return <div className="loading-screen">Loading…</div>;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <div className="app-shell">
      <header className="app-header no-print">
        <div className="brand">
          <span className="brand-mark">POS</span>
          <span className="brand-text">Counter & Back Office</span>
        </div>
        <div className="header-right">
          <nav className="app-nav">
            <NavLink to="/" end className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
              POS
            </NavLink>
            {user.role === 'manager' && (
              <NavLink
                to="/back-office"
                className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
              >
                Back Office
              </NavLink>
            )}
          </nav>
          <ThemeToggle />
          <UserMenu user={user} onLogout={() => void logout()} />
        </div>
      </header>

      <main className="app-main">
        <Routes>
          <Route
            path="/"
            element={
              <Protected>
                <Pos />
              </Protected>
            }
          />
          <Route
            path="/back-office/*"
            element={
              <Protected managerOnly>
                <BackOffice />
              </Protected>
            }
          />
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <AppFooter />
    </div>
  );
}
