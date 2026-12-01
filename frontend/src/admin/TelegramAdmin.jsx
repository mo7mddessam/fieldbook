import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { toast } from '../components/ui.jsx';

export default function TelegramAdmin() {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api('/telegram/status').then(setS).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  if (!s) return null;

  const activate = async () => {
    setBusy(true);
    try {
      await api('/telegram/setup', { method: 'POST' });
      toast('تم تفعيل البوت');
      await load();
    } catch (err) { toast(err.message, 'err'); } finally { setBusy(false); }
  };

  return (
    <section className="card">
      <h3>إشعارات تليجرام</h3>
      {!s.bot ? <p className="muted">البوت مش متظبط: اتأكد من TELEGRAM_BOT_TOKEN في Vercel.</p> : (
        <>
          <p>البوت <bdi>@{s.bot}</bdi>: <span className={`badge ${s.active ? 'green' : 'amber'}`}>{s.active ? 'مفعّل' : 'مش مفعّل'}</span></p>
          <p>حسابك: <span className={`badge ${s.linked ? 'green' : 'amber'}`}>{s.linked ? 'مربوط، هتوصلك الحجوزات' : 'مش مربوط'}</span></p>
          <div className="acts">
            <button className="btn lamp" onClick={activate} disabled={busy}>{busy ? 'ثواني...' : s.active ? 'إعادة التفعيل' : 'فعّل البوت'}</button>
            {s.active && !s.linked && <Link to="/me" className="btn ghost">اربط حسابك من هنا</Link>}
          </div>
        </>
      )}
    </section>
  );
}
