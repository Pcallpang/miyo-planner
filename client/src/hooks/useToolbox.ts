import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useApp } from '../context/AppContext';
import type { CommunityTool } from '../types';

const SEATING_FALLBACK_URL = 'https://sn-aseating.vercel.app';

/**
 * "함께 만드는 도구함"의 도구 목록·내 장착 목록·설치/좋아요/자리배치 실행을
 * App·Sidebar·MoreSheet·ToolboxView가 함께 공유하기 위한 훅.
 */
export function useToolbox(enabled: boolean) {
  const { showToast } = useApp();
  const [tools, setTools] = useState<CommunityTool[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const res = await api.listTools();
      setTools(res.tools);
      setIsAdmin(res.isAdmin);
    } catch {
      /* 초기 마이그레이션 전이나 일시 오류는 조용히 빈 목록 유지 */
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (enabled) void refresh();
    else setTools([]);
  }, [enabled, refresh]);

  const installedTools = useMemo(() => tools.filter((t) => t.installed), [tools]);
  const pendingCount = useMemo(
    () => (isAdmin ? tools.filter((t) => t.status === 'pending').length : 0),
    [tools, isAdmin],
  );

  const toggleInstall = useCallback(
    async (tool: CommunityTool) => {
      const next = !tool.installed;
      setTools((prev) =>
        prev.map((t) =>
          t.id === tool.id
            ? { ...t, installed: next, installCount: Math.max(0, t.installCount + (next ? 1 : -1)) }
            : t,
        ),
      );
      try {
        if (next) await api.installTool(tool.id);
        else await api.uninstallTool(tool.id);
        showToast('success', next ? `"${tool.title}"을(를) 내 도구함에 추가했습니다.` : `"${tool.title}"을(를) 내 도구함에서 뺐습니다.`);
      } catch (e) {
        setTools((prev) =>
          prev.map((t) =>
            t.id === tool.id
              ? { ...t, installed: !next, installCount: Math.max(0, t.installCount + (next ? -1 : 1)) }
              : t,
          ),
        );
        showToast('error', e instanceof Error ? e.message : '도구 장착을 바꾸지 못했습니다.');
      }
    },
    [showToast],
  );

  const toggleLike = useCallback(
    async (tool: CommunityTool) => {
      const next = !tool.liked;
      setTools((prev) =>
        prev.map((t) =>
          t.id === tool.id
            ? { ...t, liked: next, likeCount: Math.max(0, t.likeCount + (next ? 1 : -1)) }
            : t,
        ),
      );
      try {
        if (next) await api.likeTool(tool.id);
        else await api.unlikeTool(tool.id);
      } catch (e) {
        setTools((prev) =>
          prev.map((t) =>
            t.id === tool.id
              ? { ...t, liked: !next, likeCount: Math.max(0, t.likeCount + (next ? -1 : 1)) }
              : t,
          ),
        );
        showToast('error', e instanceof Error ? e.message : '좋아요를 반영하지 못했습니다.');
      }
    },
    [showToast],
  );

  /** 스마트 자리배치 앱을 새 탭으로 열며 구글 id_token으로 자동 로그인시킨다. */
  const openSeating = useCallback(async () => {
    const win = window.open('', '_blank');
    function go(url: string) {
      if (!win) {
        window.open(url, '_blank', 'noopener');
        return;
      }
      win.location.replace(url);
      win.opener = null;
    }
    try {
      const { idToken, appUrl } = await api.seatingToken();
      go(`${appUrl}/seating_1.html#gt=${encodeURIComponent(idToken)}`);
    } catch (e) {
      showToast('info', e instanceof Error ? e.message : '자동 로그인에 실패해 로그인 화면으로 이동합니다.');
      go(SEATING_FALLBACK_URL);
    }
  }, [showToast]);

  return {
    tools,
    installedTools,
    isAdmin,
    pendingCount,
    loading,
    refresh,
    toggleInstall,
    toggleLike,
    openSeating,
  };
}
