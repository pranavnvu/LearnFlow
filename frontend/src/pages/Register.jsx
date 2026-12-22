import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import BrandMark from '../components/BrandMark';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/documents" replace />;
  }

  const validate = () => {
    const errors = {};
    if (name.trim().length < 2) {
      errors.name = 'Enter your full name (at least 2 characters).';
    }
    if (!email.trim()) {
      errors.email = 'Enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    } else if (password.length > 72) {
      errors.password = 'Password must be 72 characters or fewer.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');

    if (!validate()) return;

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigate('/documents', { replace: true });
    } catch (error) {
      setApiError(
        getErrorMessage(error, 'Could not create your account. Please try again.'),
      );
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
            Build a calmer study library around your PDFs.
          </h2>
          <p className="mt-4 text-sm leading-[1.65] text-ink-secondary">
            Each student account has isolated document storage, notes, and vector
            search so your coursework stays private.
          </p>
          <div className="mt-8 pt-6 border-t border-border space-y-2.5 text-xs text-ink-secondary">
            <p>Powered locally by Ollama (<span className="font-mono">qwen3:8b</span>)</p>
            <p>No subscriptions or third-party document uploads</p>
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
            Create an account
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Start organizing your study PDFs and revision notes.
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
                htmlFor="register-name"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Full name
              </label>
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearFieldError('name');
                }}
                placeholder="Ananya Sharma"
                className={`w-full h-10 px-3 rounded-md border bg-surface text-sm text-ink placeholder:text-ink-muted transition-colors ${
                  fieldErrors.name ? 'border-danger' : 'border-border-strong hover:border-ink-muted'
                }`}
              />
              {fieldErrors.name && (
                <p className="mt-1.5 text-xs text-danger">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="register-email"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Email
              </label>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearFieldError('email');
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
                htmlFor="register-password"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearFieldError('password');
                  }}
                  placeholder="At least 8 characters"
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

            <div>
              <label
                htmlFor="register-confirm"
                className="block text-sm font-medium text-ink mb-1.5"
              >
                Confirm password
              </label>
              <input
                id="register-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearFieldError('confirmPassword');
                }}
                placeholder="Re-enter your password"
                className={`w-full h-10 px-3 rounded-md border bg-surface text-sm text-ink placeholder:text-ink-muted transition-colors ${
                  fieldErrors.confirmPassword
                    ? 'border-danger'
                    : 'border-border-strong hover:border-ink-muted'
                }`}
              />
              {fieldErrors.confirmPassword && (
                <p className="mt-1.5 text-xs text-danger">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full h-10 inline-flex items-center justify-center gap-2 rounded-md bg-accent text-white text-sm font-medium hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? 'Creating account...' : 'Create account'}</span>
            </button>
          </form>

          <p className="mt-6 text-sm text-ink-secondary">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-medium text-accent hover:text-accent-hover underline underline-offset-4"
            >
              Log in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
