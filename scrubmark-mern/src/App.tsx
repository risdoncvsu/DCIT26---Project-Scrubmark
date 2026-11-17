import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import type { User } from './types.ts';
import { buildAuthHeaders } from './utils.ts';
import { AuthPage } from './pages/AuthPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { VideoReviewPage } from './pages/VideoReviewPage.tsx';

function RootRedirect({ user }: { user: User | null }) {
  const [searchParams] = useSearchParams();
  const legacyVideoId = searchParams.get('v');
  if (legacyVideoId) {
    return <Navigate to={`/review/${legacyVideoId}`} replace />;
  }
  return <Navigate to={user && !user.id.startsWith('client_') ? '/dashboard' : '/login'} replace />;
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('scrubmark_user');
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });

  const handleLogin = (newUser: User) => {
    setUser(newUser);
    localStorage.setItem('scrubmark_user', JSON.stringify(newUser));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('scrubmark_user');
  };

  // Verify stored creator session against the active database (refreshes demo user ID if DB changed)
  useEffect(() => {
    if (!user || user.id.startsWith('client_')) return;
    let cancelled = false;

    const verifySession = async () => {
      try {
        const res = await fetch('/api/auth/me', {
          headers: buildAuthHeaders(user),
        });
        if (res.ok) {
          const freshUser = await res.json();
          if (!cancelled && freshUser.id !== user.id) {
            handleLogin(freshUser);
          }
          return;
        }
        // If demo user ID changed after connecting to Atlas, silently re-sync demo session
        if (user.email === 'demo@scrubmark.io') {
          const loginRes = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'demo@scrubmark.io', password: 'demo1234' }),
          });
          if (loginRes.ok && !cancelled) {
            const demoUser = await loginRes.json();
            handleLogin(demoUser);
          }
        }
      } catch {
        // ignore transient network check
      }
    };

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RootRedirect user={user} />} />
        <Route
          path="/login"
          element={<AuthPage mode="login" user={user} onLogin={handleLogin} />}
        />
        <Route
          path="/register"
          element={<AuthPage mode="register" user={user} onLogin={handleLogin} />}
        />
        <Route
          path="/dashboard"
          element={
            user && !user.id.startsWith('client_') ? (
              <DashboardPage user={user} onLogout={handleLogout} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/review/:videoId"
          element={<VideoReviewPage user={user} onLogin={handleLogin} />}
        />
      </Routes>
    </BrowserRouter>
  );
}
