import { X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';

/** 새 공지를 추가할 때마다 이 값을 올린다 — 이전 값을 본 사용자에게는 다시 뜬다. */
export const WHATS_NEW_VERSION = '2026-12-24-fullscreen';

const ITEMS = [
  {
    title: '추가 — 오른쪽 위에 전체화면 버튼이 생겼어요',
    desc: '구글 계정 표시 옆 네 모서리 버튼을 누르면 플래너가 화면 전체를 채워요. 교실 TV나 큰 모니터에 띄워 두기 좋아요. 다시 누르거나 Esc 키를 누르면 돌아와요. (태블릿·PC 전용)',
  },
  {
    title: '신규 — "함께 만드는 도구함"이 열렸어요!',
    desc: '선생님들이 AI로 만든 나만의 학급·업무 도구를 미요플래너에 올려 직접 쓰고, 다른 선생님과 함께 나눌 수 있어요. 마음에 드는 도구는 버튼 한 번으로 내 도구함에 담고 좋아요와 응원 댓글도 남길 수 있어요.',
  },
  {
    title: '변경 — 스마트 자리배치 · 품의서 작성 도우미가 도구함으로 이사했어요',
    desc: '공식 도구인 스마트 자리배치와 품의서 작성 도우미를 왼쪽 메뉴의 "도구함"으로 옮겼어요. 기본으로 담겨 있으니 그대로 쓰시면 되고, 안 쓰는 도구는 도구함에서 언제든 뺄 수 있어요.',
  },
  {
    title: '수정 — 저녁 초과근무 1시간 이중 공제 문제 해결',
    desc: '저녁 초과근무 시작 시각 기본값을 16:50으로 바로잡았어요. 이미 17:50으로 저장된 경우 초과근무 카드에 뜨는 "16:50으로 바꾸기" 버튼으로 한 번에 변경할 수 있어요.',
  },
];

const UPCOMING: { title: string; desc: string }[] = [];

interface Props {
  onClose: () => void;
}

/** 로그인 후 한 번만 보여주는 업데이트 소식 팝업. */
export default function WhatsNewModal({ onClose }: Props) {
  useEscapeKey(onClose);

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/30 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-800">✨ 업데이트 소식</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <ul className="space-y-3">
          {ITEMS.map((item) => (
            <li key={item.title}>
              <p className="text-sm font-semibold text-slate-700">{item.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
            </li>
          ))}
        </ul>

        <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-400">
          화면이 그대로면 새로고침하면 바로 사용할 수 있어요.
        </p>

        {UPCOMING.length > 0 && (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-3">
            <p className="mb-2 text-xs font-semibold text-slate-400">🔜 업데이트 예정</p>
            <ul className="space-y-2">
              {UPCOMING.map((item) => (
                <li key={item.title}>
                  <p className="text-sm font-medium text-slate-600">{item.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{item.desc}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-mint-500 py-2.5 text-sm font-semibold text-white transition hover:bg-mint-600"
        >
          확인
        </button>
      </div>
    </div>
  );
}
