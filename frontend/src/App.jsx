import { useCallback, useEffect, useState } from 'react';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const sessionKey = 'editorial-desk-session';

async function request(path, { token, ...options } = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || `Request failed (${response.status})`);
  }
  return data;
}

function AuthScreen({ onLogin }) {
  const [registering, setRegistering] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'AUTHOR' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { token, user } = await request(`/api/auth/${registering ? 'register' : 'login'}`, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onLogin({ token, user });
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
        <div>
          <p className="eyebrow">THE EDITORIAL WORKFLOW</p>
          <h1>Good stories<br />deserve a great process.</h1>
          <p className="aside-copy">A thoughtful space for writers and editors to bring work from first draft to final publication.</p>
        </div>
        <p className="aside-foot">WRITE WITH INTENTION · PUBLISH WITH CONFIDENCE</p>
      </section>
      <section className="auth-panel">
        <div className="auth-form-wrap">
          <p className="eyebrow">{registering ? 'JOIN THE DESK' : 'WELCOME BACK'}</p>
          <h2>{registering ? 'Create your account' : 'Sign in to your desk'}</h2>
          <p className="muted">{registering ? 'Choose your role to get started.' : 'Your next great piece is waiting.'}</p>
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
              </>
            )}
            <label>Email address<input name="email" type="email" autoComplete="email" value={form.email} onChange={update} required /></label>
            <label>Password<input name="password" type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={form.password} onChange={update} required minLength={registering ? 8 : undefined} /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-dark full-width" disabled={busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}<span aria-hidden="true">→</span></button>
          </form>
          <p className="switch-auth">
            {registering ? 'Already have an account?' : 'New to the desk?'}{' '}
            <button className="text-button" onClick={() => { setRegistering(!registering); setError(''); }}> {registering ? 'Sign in' : 'Create an account'}</button>
          </p>
        </div>
      </section>
    </main>
  );
}

function Status({ status }) {
  return <span className={`status status-${status.toLowerCase()}`}>{status}</span>;
}

function AuthorDashboard({ session }) {
  const [contents, setContents] = useState([]);
  const [form, setForm] = useState({ title: '', body: '' });
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await request('/api/contents/mine', { token: session.token });
    setContents(data.contents);
  }, [session.token]);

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
        token: session.token,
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
      await request(`/api/contents/${content._id}/submit`, { token: session.token, method: 'POST' });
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
        {contents.length === 0 ? <div className="empty-state"><span className="empty-icon">✳</span><p>Your stories will appear here.</p><span>Start with a draft when you’re ready.</span></div> : (
          <div className="story-list">{contents.map((content) => (
            <article className="story-card" key={content._id}>
              <div className="story-meta"><Status status={content.status} /><time>{new Date(content.updatedAt).toLocaleDateString()}</time></div>
              <h3>{content.title}</h3>
              <p className="story-excerpt">{content.body}</p>
              {content.status === 'REJECTED' && content.review?.reason && <p className="review-note"><strong>Editor’s note:</strong> {content.review.reason}</p>}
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

function EditorDashboard({ session }) {
  const [contents, setContents] = useState([]);
  const [rejectingId, setRejectingId] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const data = await request('/api/contents/submissions', { token: session.token });
    setContents(data.contents);
  }, [session.token]);

  useEffect(() => {
    load().catch((loadError) => setError(loadError.message));
  }, [load]);

  async function review(content, outcome, reviewReason = '') {
    setError('');
    setNotice('');
    try {
      await request(`/api/contents/${content._id}/review`, {
        token: session.token,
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
        <p className="queue-caption">A careful read makes all the difference.</p>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="form-success" role="status">{notice}</p>}
      {contents.length === 0 ? <div className="empty-state"><span className="empty-icon">✳</span><p>All caught up.</p><span>New submissions will appear here.</span></div> : (
        <div className="review-grid">{contents.map((content) => (
          <article className="review-card" key={content._id}>
            <div className="story-meta"><Status status={content.status} /><time>Submitted {new Date(content.submittedAt).toLocaleDateString()}</time></div>
            <h3>{content.title}</h3>
            <p className="byline">By {content.author?.name || 'Author'} · {content.author?.email}</p>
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
  const [session, setSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(sessionKey)) || null;
    } catch {
      return null;
    }
  });

  function login(nextSession) {
    localStorage.setItem(sessionKey, JSON.stringify(nextSession));
    setSession(nextSession);
  }

  function logout() {
    localStorage.removeItem(sessionKey);
    setSession(null);
  }

  if (!session) {
    return <AuthScreen onLogin={login} />;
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
      <section className="welcome">
        <p className="eyebrow">{today.toUpperCase()}</p>
        <h1>{session.user.role === 'EDITOR' ? 'Stories worth sharing.' : 'Make room for your next idea.'}</h1>
        <p>{session.user.role === 'EDITOR' ? 'Read closely. Help every story find its voice.' : 'Draft, refine, and send your work when it’s ready.'}</p>
      </section>
      {session.user.role === 'AUTHOR' ? <AuthorDashboard session={session} /> : <EditorDashboard session={session} />}
      <footer className="footer"><span>EDITORIAL DESK</span><span>Thoughtful work, thoughtfully published.</span></footer>
    </main>
  );
}
