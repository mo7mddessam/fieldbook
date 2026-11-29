import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export const Mark = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="2.4" />
    <line x1="20" y1="2" x2="20" y2="38" stroke="currentColor" strokeWidth="2.4" />
    <circle cx="20" cy="20" r="6" fill="var(--lamp)" />
  </svg>
);

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="site">
      <header className="topbar">
        <Link to="/" className="brand"><Mark /><span>مركز شباب الدبايبة</span></Link>
        <nav className="topnav">
          <NavLink to="/" end>الرئيسية</NavLink>
          <NavLink to="/book">احجز ملعب</NavLink>
          {user && <NavLink to="/me">حجوزاتي</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin">لوحة التحكم</NavLink>}
        </nav>
        <div className="topact">
          {user ? (
            <>
              <Link to="/me" className="who">{user.name}</Link>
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
        <div className="foot-in">
          <span className="brand"><Mark size={26} /><span>مركز شباب الدبايبة</span></span>
          <span className="muted">ملعب خماسي وسباعي، والاتنين مع بعض ملعب 11.</span>
        </div>
      </footer>

      <nav className="tabbar" aria-label="التنقل">
        <NavLink to="/" end>الرئيسية</NavLink>
        <NavLink to="/book" className="tab-main">احجز</NavLink>
        <NavLink to={user ? '/me' : '/login'}>{user ? 'حجوزاتي' : 'دخول'}</NavLink>
      </nav>
    </div>
  );
}
