import { useEffect, useState } from 'react';
import { STATUS } from '../utils.js';

export const toast = (message, kind = 'ok') => window.dispatchEvent(new CustomEvent('toast', { detail: { message, kind, id: Math.random() } }));

export function Toasts() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const on = (e) => {
      setItems((l) => [...l, e.detail]);
      setTimeout(() => setItems((l) => l.filter((x) => x.id !== e.detail.id)), 4200);
    };
    window.addEventListener('toast', on);
    return () => window.removeEventListener('toast', on);
  }, []);
  return (
    <div className="toasts" aria-live="polite">
      {items.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.message}</div>)}
    </div>
  );
}

export const Badge = ({ status }) => <span className={`badge ${STATUS[status]?.tone || 'gray'}`}>{STATUS[status]?.label || status}</span>;
export const Spinner = ({ label = 'جاري التحميل' }) => <div className="spinner" role="status"><i />{label}</div>;
export const Empty = ({ title, children }) => <div className="empty"><b>{title}</b>{children && <p>{children}</p>}</div>;

export function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Countdown({ to }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const left = Math.max(0, Math.floor((new Date(to).getTime() - now) / 1000));
  return <span className="mono">{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</span>;
}
