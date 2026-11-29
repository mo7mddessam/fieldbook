// خريطة الملعب: الخماسي (يمين) والسباعي (شمال)، ودايرة المنتصف = الملعب كامل (11)
// value: النوع المختار | occupied: الأنواع المشغولة دلوقتي | onSelect: لو الخريطة قابلة للضغط
export default function Pitch({ value, onSelect, occupied = [], captions = {}, compact = false }) {
  const lit = (f) => value === f || value === '11';
  const busy = (f) => occupied.includes(f);
  const act = (f) => (onSelect ? { onClick: () => onSelect(f), role: 'button', tabIndex: 0, onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && onSelect(f) } : {});

  return (
    <svg className={`pitch ${onSelect ? 'is-live' : ''} ${compact ? 'is-compact' : ''}`} viewBox="0 0 800 480" aria-label="خريطة الملعب">
      <rect className="pitch-grass" x="20" y="20" width="760" height="440" rx="10" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} className="pitch-stripe" x={20 + i * 95} y="20" width="95" height="440" opacity={i % 2 ? 0.07 : 0} />)}

      <g className={`zone ${lit('7') ? 'on' : ''} ${busy('7') ? 'busy' : ''}`} {...act('7')}>
        <rect x="324" y="20" width="456" height="440" />
        <text className="zone-name" x="590" y="205">سباعي</text>
        <text className="zone-sub" x="590" y="245">{captions[7] || '7 ضد 7'}</text>
      </g>
      <g className={`zone ${lit('5') ? 'on' : ''} ${busy('5') ? 'busy' : ''}`} {...act('5')}>
        <rect x="20" y="20" width="304" height="440" />
        <text className="zone-name" x="172" y="205">خماسي</text>
        <text className="zone-sub" x="172" y="245">{captions[5] || '5 ضد 5'}</text>
      </g>

      <g className="pitch-lines">
        <rect x="20" y="20" width="760" height="440" rx="10" />
        <line x1="400" y1="20" x2="400" y2="460" />
        <line className="net" x1="324" y1="20" x2="324" y2="460" />
        <rect x="20" y="140" width="92" height="200" />
        <rect x="20" y="192" width="34" height="96" />
        <rect x="688" y="140" width="92" height="200" />
        <rect x="746" y="192" width="34" height="96" />
      </g>

      <g className={`center ${value === '11' ? 'on' : ''} ${busy('11') ? 'busy' : ''}`} {...act('11')}>
        <circle cx="400" cy="240" r="58" />
        <text className="center-num" x="400" y="238">11</text>
        <text className="center-sub" x="400" y="266">كامل</text>
      </g>
    </svg>
  );
}
