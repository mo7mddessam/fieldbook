import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { api } from '../api.js';
import { Field, toast } from '../components/ui.jsx';

function Shell({ title, sub, children, foot }) {
  return (
    <section className="auth">
      <div className="auth-card">
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
        {children}
        <div className="auth-foot">{foot}</div>
      </div>
    </section>
  );
}

function useSubmit(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await fn(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return { busy, error, run };
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from;
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useSubmit(async () => {
    const u = await login(phone, password);
    nav(from || (u.role === 'admin' ? '/admin' : '/book'), { replace: true });
  });
  return (
    <Shell title="دخول" sub="ادخل برقم موبايلك عشان تحجز وتتابع حجوزاتك."
      foot={<><Link to="/forgot">نسيت الباسورد؟</Link><span>معندكش حساب؟ <Link to="/register" state={{ from }}>سجّل دلوقتي</Link></span></>}>
      <form onSubmit={run}>
        <Field label="رقم الموبايل"><input inputMode="tel" autoComplete="tel" placeholder="01012345678" value={phone} onChange={(e) => setPhone(e.target.value)} required /></Field>
        <Field label="الباسورد"><input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        {error && <p className="form-error">{error}</p>}
        <button className="btn lamp lg block" disabled={busy}>{busy ? 'ثواني...' : 'دخول'}</button>
      </form>
    </Shell>
  );
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from;
  const [f, setF] = useState({ name: '', phone: '', password: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const { busy, error, run } = useSubmit(async () => {
    await register(f.name, f.phone, f.password);
    toast('أهلاً بيك في مركز شباب الدبايبة');
    nav(from || '/book', { replace: true });
  });
  return (
    <Shell title="حساب جديد" sub="دقيقة واحدة وتبقى جاهز تحجز."
      foot={<span>عندك حساب؟ <Link to="/login" state={{ from }}>ادخل</Link></span>}>
      <form onSubmit={run}>
        <Field label="الاسم"><input autoComplete="name" value={f.name} onChange={set('name')} required /></Field>
        <Field label="رقم الموبايل" hint="هو اللي هتدخل بيه وهنتواصل معاك عليه"><input inputMode="tel" autoComplete="tel" placeholder="01012345678" value={f.phone} onChange={set('phone')} required /></Field>
        <Field label="الباسورد" hint="6 حروف على الأقل"><input type="password" autoComplete="new-password" value={f.password} onChange={set('password')} required /></Field>
        {error && <p className="form-error">{error}</p>}
        <button className="btn lamp lg block" disabled={busy}>{busy ? 'ثواني...' : 'إنشاء الحساب'}</button>
      </form>
    </Shell>
  );
}

export function Forgot() {
  const nav = useNavigate();
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');

  const send = useSubmit(async () => {
    await api('/user/forgot-password', { method: 'POST', body: { phone } });
    setStep(2);
  });
  const reset = useSubmit(async () => {
    await api('/user/reset-password', { method: 'POST', body: { phone, code, new_password: password } });
    toast('الباسورد اتغيّر، ادخل بيه دلوقتي');
    nav('/login', { replace: true });
  });

  return step === 1 ? (
    <Shell title="نسيت الباسورد" sub="هنبعتلك كود من 6 أرقام على تليجرام. ده بيشتغل بس لو كنت رابط حسابك بتليجرام من صفحة حسابي."
      foot={<Link to="/login">رجوع للدخول</Link>}>
      <form onSubmit={send.run}>
        <Field label="رقم الموبايل"><input inputMode="tel" placeholder="01012345678" value={phone} onChange={(e) => setPhone(e.target.value)} required /></Field>
        {send.error && <p className="form-error">{send.error}</p>}
        <button className="btn lamp lg block" disabled={send.busy}>{send.busy ? 'ثواني...' : 'ابعت الكود'}</button>
      </form>
    </Shell>
  ) : (
    <Shell title="اكتب الكود" sub="لو الرقم مربوط بتليجرام الكود وصلك هناك. صالح 10 دقايق."
      foot={<button className="link" onClick={() => setStep(1)}>ابعت كود تاني</button>}>
      <form onSubmit={reset.run}>
        <Field label="الكود"><input className="code-input" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required /></Field>
        <Field label="الباسورد الجديد" hint="6 حروف على الأقل"><input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
        {reset.error && <p className="form-error">{reset.error}</p>}
        <button className="btn lamp lg block" disabled={reset.busy}>{reset.busy ? 'ثواني...' : 'غيّر الباسورد'}</button>
      </form>
    </Shell>
  );
}
