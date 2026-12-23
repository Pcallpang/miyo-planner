import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, Sparkles, X } from 'lucide-react';
import { tourPosition } from '../../lib/tourPosition';
import { TOOLBOX_CREATE_STEPS } from './toolboxCreateGuideSteps';

type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };

interface Props {
  copiedPrompt: boolean;
  onCopyPrompt: () => Promise<void> | void;
  onClose: () => void;
}

const AI_SHORTCUTS = [
  { label: '제미나이 열기', href: 'https://gemini.google.com/' },
  { label: '챗GPT 열기', href: 'https://chatgpt.com/' },
  { label: '클로드 열기', href: 'https://claude.ai/' },
];

/**
 * "함께 만드는 도구함 > AI로 만들기 & 올리기" 탭에 처음 들어온 선생님에게
 * 실제 화면 영역을 밝게 비추며 4단계로 도구 제작 방법을 안내하는 인터랙티브 투어.
 */
export default function ToolboxCreateGuide({ copiedPrompt, onCopyPrompt, onClose }: Props) {
  const [stepIdx, setStepIdx] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{
    target: Rect | null;
    width: number;
    height: number;
    offset: number;
    cardHeight: number;
  }>({
    target: null,
    width: window.innerWidth,
    height: window.innerHeight,
    offset: 0,
    cardHeight: 320,
  });

  const step = TOOLBOX_CREATE_STEPS[stepIdx];
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TOOLBOX_CREATE_STEPS.length - 1;

  useEffect(() => {
    let frame = 0;
    let positioned = false;
    let watched: HTMLElement | null = null;
    const resize = new ResizeObserver(() => schedule());

    function measure() {
      const target = document.getElementById(step.target);
      if (target !== watched) {
        positioned = false;
        if (watched) resize.unobserve(watched);
        watched = target;
        if (target) resize.observe(target);
      }
      if (target && !positioned) {
        positioned = true;
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        panelRef.current?.focus({ preventScroll: true });
      }
      const rect = target?.getBoundingClientRect();
      const viewport = window.visualViewport;
      const next = {
        target: rect
          ? {
              left: rect.left,
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
              width: rect.width,
              height: rect.height,
            }
          : null,
        width: viewport?.width ?? window.innerWidth,
        height: viewport?.height ?? window.innerHeight,
        offset: viewport?.offsetTop ?? 0,
        cardHeight: panelRef.current?.offsetHeight || 320,
      };
      setLayout((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    if (panelRef.current) resize.observe(panelRef.current);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('scroll', schedule);
    };
  }, [step.target]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const position = tourPosition(layout.target, layout.width, layout.height, layout.cardHeight);
  const btnCls =
    'rounded-xl px-3 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint-600';

  return createPortal(
    <div>
      {layout.target ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-40 rounded-2xl border-2 border-mint-500 transition-all duration-200"
          style={{
            left: layout.target.left - 6,
            top: layout.target.top - 6,
            width: layout.target.width + 12,
            height: layout.target.height + 12,
            boxShadow: '0 0 0 9999px rgb(15 23 42 / 0.34)',
          }}
        />
      ) : (
        <div className="pointer-events-none fixed inset-0 z-40 bg-slate-900/30" />
      )}

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="toolbox-guide-title"
        tabIndex={-1}
        className="fixed z-[60] flex flex-col rounded-2xl border border-mint-200 bg-white shadow-2xl outline-none"
        style={{ ...position, top: position.top + layout.offset }}
      >
        <div className="flex shrink-0 items-start justify-between gap-2 px-5 pt-4">
          <div>
            <p className="flex items-center gap-1 text-xs font-semibold text-mint-600">
              <Sparkles size={13} />
              내 도구 만들기 안내 · {stepIdx + 1} / {TOOLBOX_CREATE_STEPS.length}
            </p>
            <h3 id="toolbox-guide-title" className="mt-1 text-base font-bold text-slate-800">
              {step.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="만들기 안내 닫기"
            className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 overflow-y-auto px-5 py-3 text-sm leading-relaxed text-slate-600" aria-live="polite">
          <p>{step.summary}</p>
          <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">{step.tip}</p>

          {step.id === 'prompt' && (
            <div className="mt-3 space-y-2">
              <button
                type="button"
                onClick={() => void onCopyPrompt()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-mint-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-mint-600"
              >
                {copiedPrompt ? <Check size={14} /> : <Copy size={14} />}
                {copiedPrompt ? '주문서 복사 완료! 다음 단계로 넘어가세요' : '지금 바로 AI 주문서 복사해 보기'}
              </button>
            </div>
          )}

          {step.id === 'ask-ai' && (
            <div className="mt-3 space-y-2">
              <div className="rounded-xl border border-mint-100 bg-mint-50/60 px-3 py-2 text-xs text-mint-900">
                <p className="font-semibold text-mint-700">이렇게 적어 보세요 (예시)</p>
                <p className="mt-1">
                  &ldquo;반별 수행평가 제출 체크표 만들어 줘. 학생 이름을 붙여넣으면 클릭으로 제출 여부를 체크하고 자동 저장되게 해 줘.&rdquo;
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AI_SHORTCUTS.map((ai) => (
                  <a
                    key={ai.label}
                    href={ai.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:border-mint-300 hover:text-mint-700"
                  >
                    {ai.label} <ExternalLink size={11} />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-slate-100 px-4 py-3">
          <div className="mb-2 flex items-center justify-center gap-1.5">
            {TOOLBOX_CREATE_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`${idx + 1}단계로 이동`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIdx ? 'w-5 bg-mint-500' : 'w-1.5 bg-slate-200 hover:bg-slate-300'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className={`${btnCls} text-slate-500 hover:bg-slate-100 disabled:opacity-30`}
            >
              <ArrowLeft size={13} className="inline" /> 이전
            </button>
            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className={`${btnCls} bg-mint-600 text-white hover:bg-mint-700`}
              >
                이해했어요! 시작하기
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(TOOLBOX_CREATE_STEPS.length - 1, i + 1))}
                className={`${btnCls} bg-mint-600 text-white hover:bg-mint-700`}
              >
                다음 <ArrowRight size={13} className="inline" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mt-1 block w-full py-1 text-[11px] text-slate-400 hover:text-slate-600"
          >
            안내 건너뛰기 (다시 안 보기)
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
