import React, { useCallback, useEffect, useState } from 'react';
import { request } from '../api/request.js';
import Status from '../components/Status.jsx';

export default function EditorDashboard() {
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
