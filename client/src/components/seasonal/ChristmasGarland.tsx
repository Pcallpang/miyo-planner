interface Props {
  className?: string;
}

const BULBS = [
  { cx: 22, cy: 10, color: '#ef4444', delay: '0s' },
  { cx: 56, cy: 15, color: '#f59e0b', delay: '0.6s' },
  { cx: 92, cy: 13, color: '#10b981', delay: '1.2s' },
  { cx: 128, cy: 8, color: '#ef4444', delay: '0.3s' },
  { cx: 164, cy: 14, color: '#38bdf8', delay: '1.5s' },
  { cx: 200, cy: 15, color: '#f59e0b', delay: '0.9s' },
  { cx: 234, cy: 10, color: '#10b981', delay: '1.8s' },
];

/** 사이드바(또는 모바일 헤더) 상단에 걸리는 얇은 꼬마전구 가랜드. */
export default function ChristmasGarland({ className = '' }: Props) {
  return (
    <div aria-hidden="true" className={`pointer-events-none w-full overflow-hidden select-none ${className}`}>
      <svg
        viewBox="0 0 256 24"
        preserveAspectRatio="none"
        className="block h-5 w-full"
        fill="none"
      >
        <path
          d="M0 3 Q64 20 128 7 Q192 20 256 3"
          stroke="#64748b"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          fill="none"
        />
        {BULBS.map((b, i) => (
          <g
            key={i}
            className="seasonal-bulb"
            style={{ animationDelay: b.delay }}
          >
            <rect x={b.cx - 1.4} y={b.cy - 2.4} width="2.8" height="2.4" rx="0.6" fill="#475569" />
            <ellipse cx={b.cx} cy={b.cy + 2.2} rx="2.7" ry="3.4" fill={b.color} />
            <circle cx={b.cx - 0.8} cy={b.cy + 1.2} r="0.8" fill="#ffffff" fillOpacity="0.7" />
          </g>
        ))}
      </svg>
    </div>
  );
}
