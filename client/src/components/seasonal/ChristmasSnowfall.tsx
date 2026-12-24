import { useSeasonal } from '../../context/SeasonalContext';

interface Flake {
  left: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
  kind: 'crystal' | 'dot';
}

/** 고정 시드로 렌더마다 위치가 튀지 않게 구성한 20개의 은은한 눈송이. */
const FLAKES: Flake[] = [
  { left: 4, size: 12, duration: 14, delay: -3, drift: 18, opacity: 0.55, kind: 'crystal' },
  { left: 10, size: 7, duration: 18, delay: -11, drift: -14, opacity: 0.45, kind: 'dot' },
  { left: 16, size: 14, duration: 16, delay: -7, drift: 22, opacity: 0.5, kind: 'crystal' },
  { left: 22, size: 8, duration: 21, delay: -2, drift: -16, opacity: 0.42, kind: 'dot' },
  { left: 28, size: 11, duration: 13, delay: -9, drift: 15, opacity: 0.52, kind: 'crystal' },
  { left: 34, size: 7, duration: 19, delay: -15, drift: -20, opacity: 0.4, kind: 'dot' },
  { left: 40, size: 13, duration: 15, delay: -5, drift: 19, opacity: 0.48, kind: 'crystal' },
  { left: 46, size: 8, duration: 22, delay: -12, drift: -12, opacity: 0.4, kind: 'dot' },
  { left: 52, size: 11, duration: 17, delay: -8, drift: 16, opacity: 0.5, kind: 'crystal' },
  { left: 58, size: 7, duration: 14, delay: -1, drift: -18, opacity: 0.45, kind: 'dot' },
  { left: 64, size: 15, duration: 20, delay: -14, drift: 24, opacity: 0.46, kind: 'crystal' },
  { left: 70, size: 8, duration: 16, delay: -6, drift: -15, opacity: 0.42, kind: 'dot' },
  { left: 76, size: 12, duration: 15, delay: -10, drift: 14, opacity: 0.52, kind: 'crystal' },
  { left: 82, size: 7, duration: 21, delay: -4, drift: -20, opacity: 0.42, kind: 'dot' },
  { left: 88, size: 13, duration: 13, delay: -13, drift: 18, opacity: 0.55, kind: 'crystal' },
  { left: 94, size: 9, duration: 18, delay: -7, drift: -16, opacity: 0.45, kind: 'dot' },
  { left: 19, size: 10, duration: 19, delay: -16, drift: 12, opacity: 0.45, kind: 'crystal' },
  { left: 49, size: 10, duration: 15, delay: -11, drift: -14, opacity: 0.45, kind: 'crystal' },
  { left: 73, size: 11, duration: 17, delay: -3, drift: 16, opacity: 0.48, kind: 'crystal' },
  { left: 91, size: 10, duration: 20, delay: -9, drift: -12, opacity: 0.48, kind: 'crystal' },
];

export default function ChristmasSnowfall() {
  const { enabled } = useSeasonal();
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="seasonal-snowfall pointer-events-none fixed inset-0 z-20 overflow-hidden select-none"
    >
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="seasonal-flake absolute -top-6"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--snow-drift' as string]: `${f.drift}px`,
          }}
        >
          {f.kind === 'crystal' ? (
            <svg viewBox="0 0 16 16" width={f.size} height={f.size} fill="none">
              <path
                d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2"
                stroke="#7dd3fc"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <circle cx="8" cy="8" r="1.4" fill="#ffffff" />
            </svg>
          ) : (
            <span className="block h-full w-full rounded-full bg-sky-200/90 shadow-[0_0_4px_rgba(125,211,252,0.75)]" />
          )}
        </span>
      ))}
    </div>
  );
}
