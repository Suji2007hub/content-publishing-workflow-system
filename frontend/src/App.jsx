import React, { useEffect, useState } from 'react';
import { request } from './api/request.js';
import AppFooter from './components/AppFooter.jsx';
import AppHeader from './components/AppHeader.jsx';
import Loading from './components/Loading.jsx';
import WelcomeSection from './components/WelcomeSection.jsx';
import AuthScreen from './pages/AuthScreen.jsx';
import AuthorDashboard from './pages/AuthorDashboard.jsx';
import EditorDashboard from './pages/EditorDashboard.jsx';

const legacySessionKey = 'editorial-desk-session';

export default function App() {
  const [session, setSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    let active = true;
    localStorage.removeItem(legacySessionKey);
    request('/api/auth/session')
      .then(({ user }) => {
        if (active && user) setSession({ user });
      })
      .catch((error) => {
        if (active) setSessionError(error.message);
      })
      .finally(() => {
        if (active) setSessionLoading(false);
      });
    return () => { active = false; };
  }, []);

  function login(nextSession) {
    setSession(nextSession);
  }

  async function logout() {
    setLogoutError('');
    try {
      await request('/api/auth/logout', { method: 'POST' });
      setSession(null);
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  if (sessionLoading) {
    return <Loading />;
  }
  if (!session) {
    return <AuthScreen onLogin={login} initialError={sessionError} />;
  }

  return (
    <main className="app-shell">
      <AppHeader user={session.user} onLogout={logout} />
      {logoutError && <p className="form-error" role="alert">{logoutError}</p>}
      <WelcomeSection role={session.user.role} />
      {session.user.role === 'AUTHOR' ? <AuthorDashboard /> : <EditorDashboard />}
      <AppFooter />
    </main>
  );
}
