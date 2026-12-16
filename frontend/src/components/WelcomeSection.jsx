import React from 'react';

export default function WelcomeSection({ role }) {
  const today = new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());
  const isEditor = role === 'EDITOR';

  return (
    <section className="welcome">
      <div>
        <p className="eyebrow">{today.toUpperCase()} <span className="welcome-divider">/</span> {role} WORKSPACE</p>
        <h1>{isEditor ? 'The review desk' : 'The writing desk'}</h1>
        <p>{isEditor
          ? 'Work through the queue in submission order. Every decision is recorded.'
          : 'Keep drafts moving. Published stories are locked as the final record.'}</p>
      </div>
      <div className="welcome-index" aria-hidden="true">
        <span>{isEditor ? '02' : '01'}</span>
        <small>{isEditor ? 'REVIEW' : 'WRITE'}</small>
      </div>
    </section>
  );
}
