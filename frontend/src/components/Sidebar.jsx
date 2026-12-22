import { useState } from 'react';
import {
  FileText,
  LogOut,
  Menu,
  MessageSquare,
  NotebookPen,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandMark from './BrandMark';

const NAV_ITEMS = [
  { to: '/documents', label: 'My Documents', icon: FileText },
  { to: '/notes', label: 'AI Notes Generator', icon: NotebookPen },
  { to: '/assistant', label: 'AI Study Assistant', icon: MessageSquare },
];

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const handleLogout = async () => {
    setSigningOut(true);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="h-16 px-5 flex items-center justify-between border-b border-border">
        <BrandMark to="/documents" size="sm" />
        <button
          type="button"
          onClick={onNavigate}
          className="lg:hidden p-1.5 rounded-md text-ink-secondary hover:text-ink hover:bg-canvas"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:bg-canvas hover:text-ink',
                ].join(' ')
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 px-2 py-2">
          <div
            className="h-8 w-8 rounded-md bg-accent-soft text-accent text-xs font-semibold flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink truncate">{user?.name}</p>
            <p className="text-xs text-ink-secondary truncate">{user?.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="mt-1 w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium text-ink-secondary hover:text-danger hover:bg-danger-soft disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
        </button>
      </div>
    </div>
  );
}

export default function Sidebar({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-20 h-14 bg-subtle border-b border-border px-4 flex items-center justify-between">
        <BrandMark to="/documents" size="sm" />
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 rounded-md text-ink-secondary hover:text-ink hover:bg-canvas"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-ink/25"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 max-w-[82vw] bg-subtle border-r border-border h-full">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-subtle border-r border-border sticky top-0 h-screen">
        <SidebarContent onNavigate={() => {}} />
      </aside>

      {/* Page content */}
      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}
