import { useSeasonal } from '../context/SeasonalContext';
import type { MiyoRole } from '../lib/seasonalTheme';

/** 빈 화면에 미요 캐릭터와 안내 문구를 표시한다. src로 미요 변형을 지정할 수 있다. */
export default function EmptyMiyo({
  message,
  size = 64,
  src = '/miyo.png',
  seasonalRole = 'empty',
}: {
  message: string;
  size?: number;
  src?: string;
  seasonalRole?: MiyoRole;
}) {
  const { resolveMiyo } = useSeasonal();
  const resolvedSrc = resolveMiyo(src, seasonalRole);

  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      {/* 캐릭터마다 가로세로 비율이 달라 높이를 기준으로 맞춘다 */}
      <img
        src={resolvedSrc}
        alt="미요"
        style={{ height: size }}
        className="w-auto max-w-full opacity-85"
        draggable={false}
      />
      <p className="text-sm text-slate-400">{message}</p>
    </div>
  );
}
