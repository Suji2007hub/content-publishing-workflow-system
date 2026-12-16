import React, { useEffect, useState } from 'react';
import { request } from './api.js';
import AuthScreen from './AuthScreen.jsx';
import AuthorDashboard from './AuthorDashboard.jsx';
import EditorDashboard from './EditorDashboard.jsx';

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
    return <main className="auth-layout"><section className="auth-panel"><p className="muted">Checking your session…</p></section></main>;
  }
  if (!session) {
    return <AuthScreen onLogin={login} initialError={sessionError} />;
  }
  const today = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Editorial Desk home"><span className="brand-mark small">ED<span>.</span></span><span>Editorial Desk</span></a>
        <div className="account">
          <div className="avatar">{session.user.name.charAt(0).toUpperCase()}</div>
          <div className="account-copy"><strong>{session.user.name}</strong><span>{session.user.role.toLowerCase()}</span></div>
          <button className="signout" onClick={logout}>Sign out</button>
        </div>
      </header>
      {logoutError && <p className="form-error" role="alert">{logoutError}</p>}
      <section className="welcome">
        <div>
          <p className="eyebrow">{today.toUpperCase()} <span className="welcome-divider">/</span> {session.user.role} WORKSPACE</p>
          <h1>{session.user.role === 'EDITOR' ? 'The review desk' : 'The writing desk'}</h1>
          <p>{session.user.role === 'EDITOR' ? 'Work through the queue in submission order. Every decision is recorded.' : 'Keep drafts moving. Published stories are locked as the final record.'}</p>
        </div>
        <div className="welcome-index" aria-hidden="true">
          <span>{session.user.role === 'EDITOR' ? '02' : '01'}</span>
          <small>{session.user.role === 'EDITOR' ? 'REVIEW' : 'WRITE'}</small>
        </div>
      </section>
      {session.user.role === 'AUTHOR' ? <AuthorDashboard /> : <EditorDashboard />}
      <footer className="footer"><span>EDITORIAL DESK</span><span>Thoughtful work, thoughtfully published.</span></footer>
    </main>
  );
}
