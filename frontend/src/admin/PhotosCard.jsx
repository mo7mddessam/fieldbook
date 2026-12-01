import { useState } from 'react';
import { api, photoUrl } from '../api.js';
import { toast } from '../components/ui.jsx';
import { FORMATS } from '../utils.js';

const MAX_CHARS = 650000;

// بنصغّر الصورة في المتصفح قبل الرفع عشان الموقع يفضل سريع
async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [width, quality] of [[1280, 0.82], [1280, 0.7], [1024, 0.7], [800, 0.65], [640, 0.6]]) {
      const scale = Math.min(1, width / img.naturalWidth);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= MAX_CHARS) return data;
    }
    throw new Error('الصورة كبيرة أوي');
  } catch (err) {
    throw new Error(err.message === 'الصورة كبيرة أوي' ? err.message : 'مقدرتش أقرا الصورة، ارفع JPG أو PNG');
  } finally { URL.revokeObjectURL(url); }
}

export default function PhotosCard({ photos, reload }) {
  const [busy, setBusy] = useState('');

  const run = async (type, fn, ok) => {
    setBusy(type);
    try { await fn(); toast(ok); await reload(); } catch (err) { toast(err.message, 'err'); } finally { setBusy(''); }
  };

  const upload = (type) => (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) run(type, async () => api(`/photos/${type}`, { method: 'PUT', body: { image: await compress(file) } }), 'تم رفع الصورة');
  };

  const remove = (type) => {
    if (window.confirm('تمسح الصورة دي؟')) run(type, () => api(`/photos/${type}`, { method: 'DELETE' }), 'تم مسح الصورة');
  };

  return (
    <section className="card">
      <h3>صور الملاعب</h3>
      <div className="photo-grid">
        {['5', '7', '11'].map((type) => (
          <div className="photo-slot" key={type}>
            <b>{FORMATS[type].name}</b>
            {photos?.[type] ? <img src={photoUrl(type, photos[type])} alt={FORMATS[type].name} /> : <div className="photo-empty">مفيش صورة</div>}
            <div className="acts">
              <label className="btn lamp sm">{busy === type ? 'ثواني...' : photos?.[type] ? 'غيّر الصورة' : 'ارفع صورة'}<input type="file" accept="image/*" hidden disabled={Boolean(busy)} onChange={upload(type)} /></label>
              {photos?.[type] && <button className="btn ghost sm" disabled={Boolean(busy)} onClick={() => remove(type)}>مسح</button>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
