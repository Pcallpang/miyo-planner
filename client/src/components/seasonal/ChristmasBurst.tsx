const PARTICLES = [
  { dx: -18, dy: -16, color: '#ef4444', glyph: '✦' },
  { dx: 0, dy: -22, color: '#f59e0b', glyph: '★' },
  { dx: 18, dy: -15, color: '#38bdf8', glyph: '❄' },
  { dx: -20, dy: 8, color: '#10b981', glyph: '❄' },
  { dx: 19, dy: 10, color: '#f59e0b', glyph: '✦' },
  { dx: 4, dy: 18, color: '#ef4444', glyph: '★' },
];

/** 할 일 완료 시 체크박스 주변에서 잠깐 터지는 크리스마스 반짝이 효과. */
export default function ChristmasBurst() {
  return (
    <span
      aria-hidden="true"
      className="seasonal-burst pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 select-none"
    >
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className="seasonal-burst-particle absolute top-0 left-0 text-[10px] leading-none font-bold"
          style={{
            color: p.color,
            ['--burst-x' as string]: `${p.dx}px`,
            ['--burst-y' as string]: `${p.dy}px`,
          }}
        >
          {p.glyph}
        </span>
      ))}
    </span>
  );
}
