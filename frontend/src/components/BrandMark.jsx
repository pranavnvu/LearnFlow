import { Link } from 'react-router-dom';

export default function BrandMark({ to = '/', size = 'md' }) {
  const textClass =
    size === 'sm' ? 'text-[17px]' : 'text-[20px]';

  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2.5 text-ink hover:opacity-90 transition-opacity"
      aria-label="LearnFlow home"
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="text-accent shrink-0"
        aria-hidden="true"
      >
        <path
          d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v18h5.5a2.5 2.5 0 0 0 2.5-2.5v-13Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M7.5 8h2M7.5 11.5h2M14.5 8h2"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`${textClass} font-semibold tracking-tight leading-none`}
        style={{ fontFamily: 'var(--font-serif)' }}
      >
        LearnFlow
      </span>
    </Link>
  );
}
