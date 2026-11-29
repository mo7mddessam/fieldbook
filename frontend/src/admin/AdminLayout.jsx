import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Mark } from '../components/Layout.jsx';

const ITEMS = [
  ['/admin', 'نظرة عامة', true],
  ['/admin/bookings', 'الحجوزات'],
  ['/admin/calendar', 'التقويم'],
  ['/admin/fixed', 'المواعيد الثابتة'],
  ['/admin/settings', 'الإعدادات'],
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="admin">
      <aside className="side">
        <Link to="/admin" className="brand"><Mark size={30} /><span>Golden Club<small>لوحة التحكم</small></span></Link>
        <nav>{ITEMS.map(([to, label, end]) => <NavLink key={to} to={to} end={end}>{label}</NavLink>)}</nav>
        <div className="side-foot">
          <Link to="/" className="muted">موقع الحجز</Link>
          <span>{user.name}</span>
          <button className="btn ghost sm" onClick={() => { logout(); nav('/'); }}>خروج</button>
        </div>
      </aside>
      <main className="admin-main"><Outlet /></main>
    </div>
  );
}
