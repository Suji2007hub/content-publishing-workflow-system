import React from 'react';

export default function AppHeader({ user, onLogout }) {
  return (
    <header className="topbar">
      <a className="brand" href="#" aria-label="Editorial Desk home"><span className="brand-mark small">ED<span>.</span></span><span>Editorial Desk</span></a>
      <div className="account">
        <div className="avatar">{user.name.charAt(0).toUpperCase()}</div>
        <div className="account-copy"><strong>{user.name}</strong><span>{user.role.toLowerCase()}</span></div>
        <button className="signout" onClick={onLogout}>Sign out</button>
      </div>
    </header>
  );
}
