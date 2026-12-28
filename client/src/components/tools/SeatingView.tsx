import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { api } from '../../lib/api';

export default function SeatingView({ visible }: { visible: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!visible) setExpanded(false);
    if (!visible || !expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', escape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', escape);
    };
  }, [visible, expanded]);

  useEffect(() => {
    let cancelled = false;
    let origin = '';
    const timeout = window.setTimeout(() => {
      if (!cancelled) setError('연결이 지연되고 있어요. 잠시 기다리거나 다시 시도해 주세요.');
    }, 30000);
    function receive(event: MessageEvent) {
      if (!origin || event.origin !== origin || event.source !== frame.current?.contentWindow) return;
      if (event.data === 'seating:escape') setExpanded(false);
      if (event.data === 'seating:ready' || event.data === 'seating:error') {
        clearTimeout(timeout);
        const ok = event.data === 'seating:ready';
        setReady(ok);
        setError(ok ? '' : '자리배치를 열지 못했어요. 구글 연결 상태를 확인하고 다시 시도해 주세요.');
      }
    }
    window.addEventListener('message', receive);
    api.seatingToken().then(({ appUrl, idToken }) => {
      if (cancelled) return;
      const url = new URL(appUrl + '/seating_1.html');
      if (url.protocol !== 'https:' || !idToken) throw new Error();
      origin = url.origin;
      url.hash = new URLSearchParams({ gt: idToken }).toString();
      setSrc(url.href);
    }).catch(() => {
      clearTimeout(timeout);
      if (!cancelled) setError('자동 로그인에 실패했어요. 환경 설정에서 구글 연결을 확인해 주세요.');
    });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      window.removeEventListener('message', receive);
    };
  }, [attempt]);

  return (
    <section hidden={!visible} className={expanded ? 'fixed inset-0 z-[100] bg-white' : '-mx-4 -my-4 lg:-mx-6'}>
      <div className={`flex flex-col ${expanded ? 'h-dvh' : 'h-[calc(100dvh-10rem)] lg:h-[calc(100dvh-6rem)]'}`}>
        <div className="flex items-center justify-between px-3 py-2">
          <h2 className="font-bold text-slate-800">스마트 자리배치</h2>
          <button className="flex items-center gap-2 rounded-lg bg-mint-50 px-3 py-2 text-sm text-mint-700"
            aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            {expanded ? '전체화면 닫기' : '전체화면'}
          </button>
        </div>
        <div className="relative min-h-0 flex-1">
          {src && <iframe ref={frame} title="스마트 자리배치" src={src}
            allow="clipboard-write" className="h-full w-full rounded-xl border-0" />}
          {!ready && <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-white p-4 text-sm text-slate-600">
            {error || '자리배치를 열고 있어요…'}
            {error && <button className="rounded-lg bg-mint-600 px-4 py-2 text-white" onClick={() => {
              setSrc('');
              setError('');
              setAttempt(n => n + 1);
            }}>다시 시도</button>}
          </div>}
        </div>
      </div>
    </section>
  );
}
