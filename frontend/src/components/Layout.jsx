import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export const Mark = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="2.4" />
    <line x1="20" y1="2" x2="20" y2="38" stroke="currentColor" strokeWidth="2.4" />
    <circle cx="20" cy="20" r="6" fill="var(--lamp)" />
  </svg>
);

const UserIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
  </svg>
);

// اسم المطور مكتوب على دايرة بتلف
const Credit = () => (
  <svg className="credit" viewBox="0 0 200 200" role="img" aria-label="Designed and developed by Mohamed Essam" direction="ltr">
    <defs><path id="credit-circle" d="M100 100 m-78 0 a78 78 0 1 1 156 0 a78 78 0 1 1 -156 0" /></defs>
    <g className="credit-spin">
      <text><textPath href="#credit-circle" textLength="486" lengthAdjust="spacing">DESIGNED &amp; DEVELOPED BY • MOHAMED ESSAM •</textPath></text>
    </g>
    <circle cx="100" cy="100" r="52" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="1.5" />
    <text className="credit-mid" x="100" y="101" textAnchor="middle" dominantBaseline="middle">ME</text>
  </svg>
);

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="site">
      <header className="topbar">
        <Link to="/" className="brand"><Mark /><span>Golden Club</span></Link>
        <nav className="topnav">
          <NavLink to="/" end>الرئيسية</NavLink>
          <NavLink to="/book">احجز ملعب</NavLink>
          {user && <NavLink to="/me">حجوزاتي</NavLink>}
        </nav>
        <div className="topact">
          {user ? (
            <>
              {user.role === 'admin' && <Link to="/admin" className="btn lamp sm dash">داشبورد</Link>}
              <NavLink to="/me" className="account" aria-label="حسابي" title="حسابي">
                <span className="who">{user.name}</span>
                <i><UserIcon /></i>
              </NavLink>
              <button className="btn ghost sm" onClick={() => { logout(); nav('/'); }}>خروج</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn ghost sm">دخول</Link>
              <Link to="/register" className="btn lamp sm">حساب جديد</Link>
            </>
          )}
        </div>
      </header>

      <main><Outlet /></main>

      <footer className="foot">
        <Credit />
      </footer>

      <nav className="tabbar" aria-label="التنقل">
        <NavLink to="/" end>الرئيسية</NavLink>
        <NavLink to="/book" className="tab-main">احجز</NavLink>
        <NavLink to={user ? '/me' : '/login'}>{user ? 'حجوزاتي' : 'دخول'}</NavLink>
      </nav>
    </div>
  );
}
