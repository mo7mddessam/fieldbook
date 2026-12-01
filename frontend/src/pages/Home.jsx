import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, photoUrl } from '../api.js';
import { DAYS, FORMATS, money, t12 } from '../utils.js';
import Pitch from '../components/Pitch.jsx';

export default function Home() {
  const nav = useNavigate();
  const [center, setCenter] = useState(null);
  const [schedule, setSchedule] = useState([]);

  useEffect(() => {
    api('/fields/center').then((c) => {
      setCenter(c);
      if (c.fields[0]) api(`/fields/${c.fields[0].id}/schedule`).then(setSchedule).catch(() => {});
    }).catch(() => {});
  }, []);

  const price = (f) => (f === '11' ? center?.price_11_per_hour : center?.fields.find((x) => x.type === f)?.price_per_hour);
  const captions = center ? { 5: `${money(price('5'))} / ساعة`, 7: `${money(price('7'))} / ساعة` } : {};

  const photos = ['5', '7', '11'].filter((f) => center?.photos?.[f]);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1><Link to="/book" title="احجز ملعب">Golden<br />Club</Link></h1>
          <p>لمّ الشلة.. وسيب الملعب علينا.</p>
          <div className="hero-cta">
            <Link to="/book" className="btn lamp lg">احجز ميعاد</Link>
            <a href="#prices" className="btn ghost lg">الأسعار</a>
          </div>
        </div>
        <div className="hero-pitch">
          <Pitch onSelect={(f) => nav(`/book?format=${f}`)} captions={captions} />
        </div>
      </section>

      {photos.length > 0 && (
        <section className="wrap">
          <h2>ملاعبنا</h2>
          <div className="shots">
            {photos.map((f) => (
              <Link to={`/book?format=${f}`} className="shot" key={f}>
                <img src={photoUrl(f, center.photos[f])} alt={`ملعب ${FORMATS[f].name}`} loading="lazy" />
                <span><b>{FORMATS[f].name}</b><small>{money(price(f))} في الساعة</small></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="wrap" id="prices">
        <h2>الأسعار</h2>
        <div className="rows">
          {['5', '7', '11'].map((f) => (
            <Link to={`/book?format=${f}`} className="row" key={f}>
              <div><b>{FORMATS[f].name}</b><span className="muted">{FORMATS[f].vs}{f === '11' && ' (الخماسي والسباعي مع بعض)'}</span></div>
              <div className="row-price">{center ? money(price(f)) : '...'}<small>في الساعة</small></div>
            </Link>
          ))}
        </div>
        {center && !center.price_11_is_custom && <p className="muted note">سعر الملعب كامل هو مجموع سعر الخماسي والسباعي.</p>}
      </section>

      <section className="wrap">
        <div>
          <h2>مواعيد الشغل</h2>
          {schedule.length === 0 ? <p className="muted">لسه المواعيد متحددتش.</p> : (
            <ul className="hours">
              {DAYS.map((d, i) => {
                const s = schedule.find((x) => x.day_of_week === i);
                return <li key={d}><span>{d}</span><b>{s ? `${t12(s.open_time.slice(0, 5))} - ${t12(s.close_time.slice(0, 5))}` : 'مقفول'}</b></li>;
              })}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
