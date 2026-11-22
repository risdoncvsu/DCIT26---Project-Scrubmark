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

}