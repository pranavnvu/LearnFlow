import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandMark from './BrandMark';

export default function Navbar() {
  const { isAuthenticated } = useAuth();

  return (
    <header className="sticky top-0 z-20 bg-canvas/95 border-b border-border">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <BrandMark to="/" />

        <nav className="flex items-center gap-3 sm:gap-5" aria-label="Primary navigation">
          {isAuthenticated ? (
            <Link
              to="/documents"
              className="inline-flex items-center justify-center h-9 px-4 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors"
            >
              My Documents
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-ink-secondary hover:text-ink transition-colors px-2 py-1"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center h-9 px-4 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover transition-colors whitespace-nowrap"
              >
                Create account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
