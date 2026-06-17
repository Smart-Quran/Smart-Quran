import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6 bg-slate-950">
      <div className="text-center max-w-sm">
        <p className="arabic-text text-5xl mb-4" style={{ color: 'var(--color-gold)' }}>٤٠٤</p>
        <h1 className="text-base font-semibold text-slate-200 mb-2">Page not found</h1>
        <p className="text-xs text-slate-500 mb-6">
          The page you're looking for doesn't exist or the verse key is invalid.
        </p>
        <Link
          href="/"
          className="px-5 py-2.5 text-sm bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl transition-colors inline-block"
        >
          Browse Surahs
        </Link>
      </div>
    </div>
  );
}
