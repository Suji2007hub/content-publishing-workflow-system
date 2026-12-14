import React, { useCallback, useEffect, useState } from 'react';

function resolveApiConfig() {
  const configuredUrl = import.meta.env.VITE_API_URL?.trim();
  if (import.meta.env.PROD && !configuredUrl) {
    return {
      url: '',
      error: 'The deployed frontend is missing VITE_API_URL. Configure it with the HTTPS backend URL and rebuild.',
    };
  }

  try {
    const apiUrl = new URL(configuredUrl || `http://${window.location.hostname}:3000`);
    if (!['http:', 'https:'].includes(apiUrl.protocol)) {
      throw new Error('The API URL must use HTTP or HTTPS.');
    }
    if (import.meta.env.PROD && apiUrl.protocol !== 'https:') {
      return {
        url: '',
        error: 'The deployed API URL must use HTTPS so secure authentication cookies can be sent.',
      };
    }

    const localHosts = ['localhost', '127.0.0.1'];

    if (
      import.meta.env.DEV &&
      localHosts.includes(window.location.hostname) &&
      localHosts.includes(apiUrl.hostname)
    ) {
      apiUrl.hostname = window.location.hostname;
    }

    return { url: apiUrl.href.replace(/\/$/, ''), error: '' };
  } catch {
    return {
      url: '',
      error: 'VITE_API_URL must be a valid absolute HTTP or HTTPS URL.',
    };
  }
}

const { url: API_URL, error: API_CONFIG_ERROR } = resolveApiConfig();
const legacySessionKey = 'editorial-desk-session';

async function request(path, options = {}) {
  if (API_CONFIG_ERROR) {
    throw new Error(API_CONFIG_ERROR);
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(`Cannot reach the API at ${API_URL}. Check that the backend is running and VITE_API_URL is correct.`);
    }
    throw error;
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }
  return data;
}

function AuthScreen({ onLogin, initialError }) {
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

function Status({ status }) {
  return <span className={`status status-${status.toLowerCase()}`}>{status}</span>;
}

function AuthorDashboard() {
  const [contents, setContents] = useState([]);
  const [form, setForm] = useState({ title: '', body: '' });
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await request('/api/contents/mine');
    setContents(data.contents);
  }, []);

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, [load]);

  async function saveDraft(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request(editingId ? `/api/contents/${editingId}` : '/api/contents', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify(form),
      });
      setForm({ title: '', body: '' });
      setEditingId(null);
      setNotice(editingId ? 'Your changes are saved.' : 'Draft saved.');
      await load();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitForReview(content) {
    setError('');
    setNotice('');
    try {
      await request(`/api/contents/${content._id}/submit`, { method: 'POST' });
      setNotice('Your story has been sent to the editor.');
      await load();
    } catch (submitError) {
      setError(submitError.message);
    }
  }

  function startEditing(content) {
    setEditingId(content._id);
    setForm({ title: content.title, body: content.body });
    setError('');
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="dashboard-grid">
      <section className="composer">
        <div className="section-heading">
          <div><p className="eyebrow">{editingId ? 'REFINE YOUR STORY' : 'YOUR STORY STARTS HERE'}</p><h2>{editingId ? 'Edit your draft' : 'New draft'}</h2></div>
          {editingId && <button className="text-button" onClick={() => { setEditingId(null); setForm({ title: '', body: '' }); }}>Cancel edit</button>}
        </div>
        <form onSubmit={saveDraft} className="stack-form">
          <label>Story title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={200} required placeholder="Give your story a title" /></label>
          <label>Your story<textarea value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} maxLength={50000} required rows={10} placeholder="Start writing here…" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {notice && <p className="form-success" role="status">{notice}</p>}
          <button className="button button-dark" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Save as draft'}<span aria-hidden="true">→</span></button>
        </form>
      </section>
      <section className="content-list">
        <div className="section-heading">
          <div><p className="eyebrow">YOUR WORKSPACE</p><h2>Your stories <span className="count">{contents.length}</span></h2></div>
        </div>
        <div className="status-summary" aria-label="Story counts by status">
          {['DRAFT', 'SUBMITTED', 'PUBLISHED', 'REJECTED'].map((status) => (
            <div className="status-total" key={status}>
              <strong>{contents.filter((content) => content.status === status).length}</strong>
              <span>
                {status === 'SUBMITTED'
                  ? 'In review'
                  : status === 'REJECTED'
                    ? 'Changes requested'
                    : status.toLowerCase()}
              </span>
            </div>
          ))}
        </div>
        {contents.length === 0 ? <div className="empty-state"><span className="empty-icon">✳</span><p>Your stories will appear here.</p><span>Start with a draft when you’re ready.</span></div> : (
          <div className="story-list">{contents.map((content) => (
            <article className="story-card" key={content._id}>
              <div className="story-meta"><Status status={content.status} /><time>{new Date(content.updatedAt).toLocaleDateString()}</time></div>
              <h3>{content.title}</h3>
              <p className="story-excerpt">{content.body}</p>
              {content.status === 'REJECTED' && content.review?.reason && <p className="review-note"><strong>Editor’s note:</strong> {content.review.reason}</p>}
              {!!content.reviewHistory?.length && (
                <details className="review-history">
                  <summary>Review history <span>{content.reviewHistory.length} {content.reviewHistory.length === 1 ? 'decision' : 'decisions'}</span></summary>
                  <ol>
                    {[...content.reviewHistory].reverse().map((review, index) => (
                      <li key={`${review.reviewedAt}-${index}`}>
                        <div className="history-heading">
                          <Status status={review.outcome} />
                          <time>{new Date(review.reviewedAt).toLocaleDateString()}</time>
                        </div>
                        <p>{review.outcome === 'PUBLISHED' ? 'Published' : 'Changes requested'} by {review.reviewedBy?.name || 'Editor'}</p>
                        {review.reason && <blockquote>{review.reason}</blockquote>}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              <div className="story-actions">
                {(content.status === 'DRAFT' || content.status === 'REJECTED') && <button className="button button-light" onClick={() => startEditing(content)}>Edit draft</button>}
                {(content.status === 'DRAFT' || content.status === 'REJECTED') && <button className="button button-text" onClick={() => submitForReview(content)}>Submit for review →</button>}
                {content.status === 'PUBLISHED' && <span className="immutable-note">Published · locked for editing</span>}
              </div>
            </article>
          ))}</div>
        )}
      </section>
    </div>
  );
}

function EditorDashboard() {
  const [contents, setContents] = useState([]);
  const [rejectingId, setRejectingId] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const data = await request('/api/contents/submissions');
    setContents(data.contents);
  }, []);

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, [load]);

  async function review(content, outcome, reviewReason = '') {
    setError('');
    setNotice('');
    try {
      await request(`/api/contents/${content._id}/review`, {
        method: 'POST',
        body: JSON.stringify({ outcome, reason: reviewReason }),
      });
      setRejectingId(null);
      setReason('');
      setNotice(outcome === 'PUBLISHED' ? 'Story published successfully.' : 'Story returned to its author.');
      await load();
    } catch (reviewError) {
      setError(reviewError.message);
    }
  }

  return (
    <section className="editorial-queue">
      <div className="section-heading">
        <div><p className="eyebrow">THE EDITORIAL DESK</p><h2>Review queue <span className="count">{contents.length}</span></h2></div>
        <p className="queue-caption">Oldest submissions appear first.</p>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {contents.length === 0 ? <div className="empty-state"><span className="empty-icon">✳</span><p>All caught up.</p><span>New submissions will appear here.</span></div> : (
        <div className="review-grid">{contents.map((content) => (
          <article className="review-card" key={content._id}>
            <div className="story-meta"><Status status={content.status} /><time>Submitted {new Date(content.submittedAt).toLocaleDateString()}</time></div>
            <h3>{content.title}</h3>
            <p className="byline">By {content.author?.name || content.author?.userId?.name || 'Author'} · {content.author?.userId?.email}</p>
            <p className="review-body">{content.body}</p>
            {rejectingId === content._id && (
              <label className="reason-label">A note for the author<textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Share what could be improved…" /></label>
            )}
            <div className="story-actions">
              <button className="button button-dark" onClick={() => review(content, 'PUBLISHED')}>Publish story →</button>
              {rejectingId === content._id ? (
                <button className="button button-light" disabled={!reason.trim()} onClick={() => review(content, 'REJECTED', reason)}>Send back</button>
              ) : (
                <button className="button button-light" onClick={() => { setRejectingId(content._id); setReason(''); }}>Request changes</button>
              )}
            </div>
          </article>
        ))}</div>
      )}
    </section>
  );
}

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
