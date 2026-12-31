import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeft, Heart, ShieldCheck, Trash2, Users } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import ToolSandboxFrame from './ToolSandboxFrame';
import type { CommunityTool, CommunityToolDetail } from '../../types';

const Election = lazy(() => import('../../election/PollHub'));

interface Props {
  toolId: string;
  onBackToToolbox: () => void;
  onToggleLike: (tool: CommunityTool) => Promise<void>;
  onToggleInstall: (tool: CommunityTool) => Promise<void>;
}

/** 사이드바에서 장착한 미니도구를 눌렀을 때 오른쪽 넓은 화면에 실행하는 뷰. */
export default function ToolRunnerView({ toolId, onBackToToolbox, onToggleLike, onToggleInstall }: Props) {
  const { showToast, status } = useApp();
  const [tool, setTool] = useState<CommunityToolDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .getTool(toolId)
      .then((res) => {
        if (!cancelled) setTool(res.tool);
      })
      .catch((e) => {
        if (!cancelled) {
          showToast('error', e instanceof ApiError ? e.message : '도구를 불러오지 못했습니다.');
          setTool(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [toolId, showToast]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl bg-white p-10 text-center text-sm text-slate-400 shadow-sm ring-1 ring-slate-100">
        도구를 불러오는 중입니다…
      </div>
    );
  }

  if (!tool) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl bg-white p-10 text-center shadow-sm ring-1 ring-slate-100">
        <p className="text-sm text-slate-500">이 도구를 찾을 수 없거나 접근할 수 없습니다.</p>
        <button
          type="button"
          onClick={onBackToToolbox}
          className="mt-4 rounded-xl bg-mint-500 px-4 py-2 text-sm font-semibold text-white hover:bg-mint-600"
        >
          함께 만드는 도구함으로 돌아가기
        </button>
      </div>
    );
  }

  async function handleLike() {
    if (!tool) return;
    const next = !tool.liked;
    setTool((prev) =>
      prev ? { ...prev, liked: next, likeCount: Math.max(0, prev.likeCount + (next ? 1 : -1)) } : prev,
    );
    await onToggleLike(tool);
  }

  async function handleRemove() {
    if (!tool) return;
    await onToggleInstall(tool);
    onBackToToolbox();
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3.5 shadow-sm ring-1 ring-slate-100">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackToToolbox}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="도구함으로 돌아가기"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-bold text-slate-800">{tool.title}</h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                {tool.category}
              </span>
              {tool.status !== 'approved' && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                  {tool.status === 'pending' ? '승인 대기 · 나만 사용 중' : '나만 사용 중'}
                </span>
              )}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>by {tool.authorName}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Users size={12} /> 사용 중 {tool.installCount}명
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-mint-600">
                <ShieldCheck size={12} /> {tool.kind === 'builtin-election' ? '학생에게는 참여 화면만 보여 주세요' : ['builtin-cleaning', 'builtin-sports'].includes(tool.kind) ? '기기 저장 · 공용 기기에서는 번호만 사용하세요' : '안전 격리 실행 중 · 학생 주민번호·연락처 등 민감 개인정보 입력 주의'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void handleLike()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              tool.liked
                ? 'border-rose-200 bg-rose-50 text-rose-600'
                : 'border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:text-rose-500'
            }`}
          >
            <Heart size={14} fill={tool.liked ? 'currentColor' : 'none'} />
            {tool.likeCount}
          </button>
          {tool.installed && (
            <button
              type="button"
              onClick={() => void handleRemove()}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 transition hover:border-rose-200 hover:text-rose-500"
            >
              <Trash2 size={13} /> 내 플래너에서 빼기
            </button>
          )}
        </div>
      </div>

      {tool.isOfficial && tool.id === 'builtin-election' && tool.kind === 'builtin-election' ? (
        <Suspense fallback="선거 준비 중…"><Election /></Suspense>
      ) : tool.isOfficial && tool.id === 'builtin-sports' && tool.kind === 'builtin-sports' ? (
        <iframe title={tool.title} allowFullScreen className="h-[82vh] w-full rounded-2xl border-0"
          src={'/sports.html#' + encodeURIComponent(status?.email || 'local')} />
      ) : tool.isOfficial && tool.id === 'builtin-cleaning' && tool.kind === 'builtin-cleaning' ? (
        <iframe title={tool.title} allowFullScreen className="h-[78vh] w-full rounded-2xl border-0"
          src={'/cleaning.html#' + encodeURIComponent(status?.email || 'local')} />
      ) : <ToolSandboxFrame
        toolId={tool.id}
        htmlCode={tool.htmlCode}
        title={tool.title}
        className="min-h-[74vh] shadow-sm"
      />}
    </div>
  );
}
