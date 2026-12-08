import React, { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useSearchParams,
  useLocation,
} from 'react-router-dom';
import type { User } from './types.ts';
import { buildAuthHeaders } from './utils.ts';
import { AuthPage } from './pages/AuthPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { VideoReviewPage } from './pages/VideoReviewPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RootRedirect({ user }: { user: User | null }) {
  const [searchParams] = useSearchParams();
  const legacyVideoId = searchParams.get('v');
  if (legacyVideoId) {
    return <Navigate to={`/review/${legacyVideoId}`} replace />;
  }
  return <Navigate to={user && !user.id.startsWith('client_') ? '/dashboard' : '/login'} replace />;
}

function ProtectedCreatorRoute({
  user,
  children,
}: {
  user: User | null;
  children: React.ReactElement;
}) {
  if (!user || user.id.startsWith('client_')) {
    return <Navigate to="/login" replace />;
  }
  return children;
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
      }
    };

    verifySession();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  return (
    <BrowserRouter>
      <ScrollToTop />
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
            <ProtectedCreatorRoute user={user}>
              <DashboardPage user={user as User} onLogout={handleLogout} />
            </ProtectedCreatorRoute>
          }
        />
        <Route
          path="/review/:videoId"
          element={<VideoReviewPage user={user} onLogin={handleLogin} />}
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
