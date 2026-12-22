import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/documents" replace />;
  }

  const validate = () => {
    const errors = {};
    if (!email.trim()) {
      errors.email = 'Enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Enter your password.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');

    if (!validate()) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      const redirectTo = location.state?.from?.pathname || '/documents';
      navigate(redirectTo === '/login' || redirectTo === '/register' ? '/documents' : redirectTo, {
        replace: true,
      });
    } catch (error) {
      setApiError(getErrorMessage(error, 'Unable to log in. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas grid grid-cols-1 lg:grid-cols-12">
      {/* Quiet editorial side panel */}
      <aside className="hidden lg:flex lg:col-span-5 bg-subtle border-r border-border flex-col justify-between p-12">
        <BrandMark to="/" />

        <div className="max-w-sm">
          <h2 className="text-[28px] leading-[1.2] font-semibold text-ink">
            Pick up right where your reading left off.
          </h2>
          <p className="mt-4 text-sm leading-[1.65] text-ink-secondary">
            Your uploaded PDFs, saved revision notes, and study conversations stay
            organized privately under your account.
          </p>
          <div className="mt-8 pt-6 border-t border-border space-y-2.5 text-xs text-ink-secondary">
            <p>1. Upload course PDFs to your personal library</p>
            <p>2. Generate structured notes in six study formats</p>
            <p>3. Ask questions grounded in your document text</p>
          </div>
        </div>

        <p className="text-xs text-ink-muted">LearnFlow · Focused study workspace</p>
      </aside>

      {/* Form column */}
      <main className="lg:col-span-7 flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[400px] mx-auto">
          <div className="lg:hidden mb-8">
            <BrandMark to="/" />
          </div>

          <h1 className="text-[28px] font-semibold text-ink leading-tight">
            Log in
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Access your documents, notes, and study assistant.
          </p>

          {apiError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-2.5 rounded-md border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{apiError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                }}
                placeholder="you@university.edu"
                className={`w-full h-10 px-3 rounded-md border bg-surface text-sm text-ink placeholder:text-ink-muted transition-colors ${
                  fieldErrors.email ? 'border-danger' : 'border-border-strong hover:border-ink-muted'
                }`}
              />
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs text-danger">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                  }}
                  placeholder="Enter your password"
                  className={`w-full h-10 pl-3 pr-10 rounded-md border bg-surface text-sm text-ink placeholder:text-ink-muted transition-colors ${
                    fieldErrors.password
                      ? 'border-danger'
                      : 'border-border-strong hover:border-ink-muted'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1.5 text-xs text-danger">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full h-10 inline-flex items-center justify-center gap-2 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Logging in...' : 'Log in'}</span>
            </button>
          </form>

          <p className="mt-6 text-sm text-ink-secondary">
            New to LearnFlow?{' '}
            <Link
              to="/register"
              className="font-medium text-accent hover:text-accent-hover underline underline-offset-4"
            >
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
