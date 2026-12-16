import React, { useCallback, useEffect, useState } from 'react';
import { request } from '../api/request.js';
import Status from '../components/Status.jsx';

export default function AuthorDashboard() {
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
