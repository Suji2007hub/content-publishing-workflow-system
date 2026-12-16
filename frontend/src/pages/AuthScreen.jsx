import React, { useState } from 'react';
import { request } from '../api/request.js';

export default function AuthScreen({ onLogin, initialError }) {
  const [registering, setRegistering] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'AUTHOR', editorInviteCode: '' });
  const [error, setError] = useState(initialError || '');
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { user } = await request(`/api/auth/${registering ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(registering ? form : { email: form.email, password: form.password }),
      });
      onLogin({ user });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-aside">
        <div className="brand-mark">ED<span>.</span></div>
        <div className="auth-message">
          <h1>Create. Review. Publish.</h1>
          <p className="auth-tagline">A simple workspace to create, manage, review, and publish content.</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-form-wrap" key={registering ? 'register' : 'login'}>
          <p className="eyebrow">{registering ? 'ACCOUNT SETUP' : 'SECURE SIGN IN'}</p>
          <h2>{registering ? 'Create an account' : 'Open your workspace'}</h2>
          <form onSubmit={submit} className="stack-form">
            {registering && (
              <>
                <label>Name<input name="name" autoComplete="name" value={form.name} onChange={update} required maxLength={100} /></label>
                <label className="select-label">I am an
                  <select name="role" value={form.role} onChange={update}>
                    <option value="AUTHOR">Author</option>
                    <option value="EDITOR">Editor</option>
                  </select>
                </label>
                {form.role === 'EDITOR' && (
                  <label>Editor invitation code
                    <input
                      name="editorInviteCode"
                      type="password"
                      autoComplete="off"
                      value={form.editorInviteCode}
                      onChange={update}
                      required
                    />
                  </label>
                )}
              </>
            )}
            <label>Email address
              <span className="email-input-wrap">
                <input name="email" type="email" autoComplete="email" value={form.email} onChange={update} required />
                <svg className="email-input-icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
              </span>
            </label>
            <div className="password-field-group">
              <label htmlFor="auth-password">Password</label>
              <span className="password-input-wrap">
                <input id="auth-password" name="password" type={passwordVisible ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} value={form.password} onChange={update} required minLength={registering ? 8 : undefined} />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  aria-pressed={passwordVisible}
                  onClick={() => setPasswordVisible(!passwordVisible)}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    {passwordVisible ? (
                      <>
                        <path d="M3 3l18 18" />
                        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                        <path d="M9.9 5.1A10.9 10.9 0 0 1 12 4.9c5.5 0 9 7.1 9 7.1a14 14 0 0 1-3.2 3.8" />
                        <path d="M6.6 6.6A14 14 0 0 0 3 12s3.5 7.1 9 7.1a10 10 0 0 0 3-.5" />
                      </>
                    ) : (
                      <>
                        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </>
                    )}
                  </svg>
                </button>
              </span>
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-dark full-width" disabled={busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}<span className="button-arrow" aria-hidden="true">→</span></button>
          </form>
          <p className="switch-auth">
            {registering ? 'Already have an account?' : 'New to the desk?'}{' '}
            <button className="text-button" onClick={() => { setRegistering(!registering); setPasswordVisible(false); setError(''); setForm({ ...form, editorInviteCode: '' }); }}> {registering ? 'Sign in' : 'Create an account'}</button>
          </p>
        </div>
      </section>
    </main>
  );
}
