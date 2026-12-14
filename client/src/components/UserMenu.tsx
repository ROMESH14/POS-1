import type { User } from '../types';

interface UserMenuProps {
  user: User;
  onLogout: () => void;
}

function UserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 19.2c1.6-3 4-4.5 7-4.5s5.4 1.5 7 4.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M14 16l4-4-4-4M8.5 12H18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function UserMenu({ user, onLogout }: UserMenuProps) {
  return (
    <div className="user-menu">
      <div className="user-menu-info">
        <span className="user-menu-avatar" aria-hidden="true">
          <UserIcon />
        </span>
        <div className="user-menu-text">
          <strong>{user.display_name}</strong>
          <span>{user.role}</span>
        </div>
      </div>
      <button
        type="button"
        className="user-logout-btn"
        onClick={onLogout}
        title="Log out"
        aria-label="Log out"
      >
        <LogoutIcon />
        <span>Log out</span>
      </button>
    </div>
  );
}
