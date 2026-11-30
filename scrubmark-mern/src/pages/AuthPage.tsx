import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  Film,
  ArrowRight,
  Play,
  CheckCircle2,
  Lock,
  Mail,
  User as UserIcon,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { User } from '../types.ts';

interface AuthPageProps {
  mode: 'login' | 'register';
  user: User | null;
  onLogin: (user: User) => void;
}

export function AuthPage({ mode, user, onLogin }: AuthPageProps) {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [guestLinkInput, setGuestLinkInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  React.useEffect(() => {
    setError(null);
  }, [mode]);

  if (user && !user.id.startsWith('client_')) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email: email.trim(), password }
          : { name: name.trim(), email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed. Please verify your credentials.');
        setIsSubmitting(false);
        return;
      }

      onLogin(data);
      navigate('/dashboard', { replace: true });
    } catch {
      setError('Unable to reach the ScrubMark server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'demo@scrubmark.io',
          password: 'demo1234',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        onLogin(data);
        navigate('/dashboard', { replace: true });
      } else {
        setError(data.error || 'Could not load demo workspace.');
      }
    } catch {
      setError('Failed to connect to demo workspace.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenReviewLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = guestLinkInput.trim();
    if (!raw) return;

    const reviewMatch = raw.match(/\/review\/([a-zA-Z0-9_-]+)/);
    const legacyMatch = raw.match(/[?&]v=([a-zA-Z0-9_-]+)/);
    const targetId = reviewMatch?.[1] || legacyMatch?.[1] || raw;
    navigate(`/review/${encodeURIComponent(targetId)}`);
  };

  return (
    <div className="min-h-[100dvh] bg-neutral-950 text-neutral-100 flex flex-col">
      <header className="h-16 border-b border-neutral-800/80 px-6 lg:px-10 flex items-center justify-between gap-8 shrink-0">
        <Link
          to="/"
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          ScrubMark
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-400">
          <a
            href="#workflow"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Frame Accuracy
          </a>
          <a
            href="#sources"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            YouTube & Drive
          </a>
          <Link
            to="/login"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              mode === 'login' ? 'text-white' : 'hover:text-white'
            }`}
          >
            Creator Sign In
          </Link>
          <Link
            to="/register"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              mode === 'register' ? 'text-white' : 'hover:text-white'
            }`}
          >
            Create Account
          </Link>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            Launch Demo Studio
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start lg:items-center">
        <div className="order-2 lg:order-1 lg:col-span-7 space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-neutral-400 font-mono tabular-nums">
              <span>Frame-Accurate Video Review</span>
              <span aria-hidden="true">·</span>
              <span>YouTube & Google Drive Cuts</span>
              <span aria-hidden="true">·</span>
              <span>Client Share Links</span>
            </div>

            <h1
              className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Stop deciphering vague email timestamps on video cuts.
            </h1>

            <p className="text-base text-neutral-400 max-w-xl leading-relaxed">
              ScrubMark binds every client note to an exact timecode. Paste an unlisted YouTube
              cut or Google Drive preview link, share the room URL with stakeholders, and jump
              straight to the exact frame with a single click.
            </p>
          </div>

          <div
            id="workflow"
            className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-neutral-800/80"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-purple-400">
                <Film size={14} />
                <span>01. Load Any Cut</span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Supports unlisted YouTube uploads and Google Drive video preview links without
                re-encoding.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-purple-400">
                <Play size={14} />
                <span>02. Auto-Pause Notes</span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Focusing the note composer automatically pauses playback and locks the current
                timecode.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-purple-400">
                <CheckCircle2 size={14} />
                <span>03. Resolve Revisions</span>
              </div>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Clients join via link with zero account friction; editors check off notes as cuts
                lock.
              </p>
            </div>
          </div>

          <div id="sources" className="pt-6 border-t border-neutral-800/80 max-w-xl">
            <form onSubmit={handleOpenReviewLink} className="space-y-2.5">
              <label className="block text-xs font-medium text-neutral-300">
                Have a client review link or room ID? Jump directly to the screening room:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={guestLinkInput}
                  onChange={(e) => setGuestLinkInput(e.target.value)}
                  placeholder="Paste /review/... link or Room ID"
                  className="flex-1 h-11 bg-neutral-900 border border-neutral-800 focus:border-purple-500 rounded-xl px-3.5 text-xs sm:text-sm text-white outline-none transition-colors"
                />
                <button
                  type="submit"
                  className="h-11 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <span>Open Room</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="order-1 lg:order-2 lg:col-span-5">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 sm:p-8 space-y-5 sm:space-y-6">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">
                  {mode === 'login' ? 'Creator Sign In' : 'Create Creator Account'}
                </h2>
                <span className="text-xs font-mono text-neutral-400">
                  {mode === 'login' ? 'Workspace Access' : 'New Studio'}
                </span>
              </div>
              <p className="text-xs text-neutral-400">
                {mode === 'login'
                  ? 'Sign in to manage your video review rooms and resolve client feedback.'
                  : 'Register a creator workspace to host video cuts and share review links.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-950 rounded-xl border border-neutral-800">
              <Link
                to="/login"
                className={`py-2 text-center text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'login'
                    ? 'bg-purple-600 text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className={`py-2 text-center text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'register'
                    ? 'bg-purple-600 text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Register
              </Link>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-950/50 border border-red-800/70 text-xs text-red-200">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-neutral-300">
                    Creator or Studio Name
                  </label>
                  <div className="relative">
                    <UserIcon
                      size={15}
                      className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                    />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Risdon Studio"
                      className="w-full h-11 bg-neutral-950 border border-neutral-800 focus:border-purple-500 rounded-xl pl-10 pr-3.5 text-sm text-white outline-none transition-colors"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-neutral-300">Email Address</label>
                <div className="relative">
                  <Mail
                    size={15}
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                  />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="editor@studio.com"
                    className="w-full h-11 bg-neutral-950 border border-neutral-800 focus:border-purple-500 rounded-xl pl-10 pr-3.5 text-sm text-white outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-neutral-300">Password</label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full h-11 bg-neutral-950 border border-neutral-800 focus:border-purple-500 rounded-xl pl-10 pr-11 text-sm text-white outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-neutral-400 hover:text-white transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-11 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In to Workspace'
                  : 'Create Creator Workspace'}
              </button>
            </form>

            <div className="pt-4 border-t border-neutral-800 space-y-3">
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={isSubmitting}
                className="w-full h-10 rounded-xl bg-neutral-950 hover:bg-neutral-800 border border-neutral-800 text-xs font-medium text-neutral-200 transition-colors cursor-pointer"
              >
                Instant Demo Sign-In (demo@scrubmark.io)
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
