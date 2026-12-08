import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Film } from 'lucide-react';

export function NotFoundPage() {
  const location = useLocation();

  return (
    <div className="min-h-[100dvh] bg-neutral-950 text-neutral-100 flex flex-col">
      <header className="h-16 border-b border-neutral-800 px-6 lg:px-10 flex items-center justify-between gap-8 shrink-0">
        <Link
          to="/"
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          ScrubMark
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-400">
          <Link to="/dashboard" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Dashboard
          </Link>
          <Link to="/login" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Sign In
          </Link>
          <Link to="/register" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Register
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/"
            className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Go Home
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-center mx-auto text-purple-400">
            <Film size={22} />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-mono tabular-nums text-purple-400">Error 404 · Page Not Found</p>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              This route does not exist
            </h1>
            <p className="text-xs text-neutral-400 leading-relaxed">
              No screening room or workspace view was found at{' '}
              <span className="font-mono text-neutral-300 break-all">{location.pathname}</span>.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <Link
              to="/dashboard"
              className="w-full sm:w-auto h-10 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Return to Workspace</span>
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto h-10 px-4 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-200 inline-flex items-center justify-center transition-colors"
            >
              Creator Sign In
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
