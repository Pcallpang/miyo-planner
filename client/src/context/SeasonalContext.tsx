import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react';
import {
  getActiveSeasonalEvent,
  getSeasonalMuteKey,
  resolveSeasonalMiyo,
  type MiyoRole,
  type SeasonalEventId,
} from '../lib/seasonalTheme';
import { useLocalStorage } from '../lib/storage';

interface SeasonalContextValue {
  /** 현재 날짜(또는 미리보기 쿼리) 기준 활성 이벤트. 기간 외에는 null */
  event: SeasonalEventId | null;
  /** 사용자가 끄지 않아 화면에 실제 적용 중인지 여부 */
  enabled: boolean;
  /** 사용자가 수동으로 껐는지 여부 */
  muted: boolean;
  toggleMuted: () => void;
  /** 시즌 활성 시 기본 미요 경로를 겨울 미요 등으로 치환 */
  resolveMiyo: (defaultSrc: string, role?: MiyoRole) => string;
}

const SeasonalContext = createContext<SeasonalContextValue>({
  event: null,
  enabled: false,
  muted: false,
  toggleMuted: () => {},
  resolveMiyo: (src) => src,
});

export function SeasonalProvider({ children }: { children: ReactNode }) {
  const event = useMemo(() => getActiveSeasonalEvent(), []);
  const muteKey = useMemo(
    () => (event ? getSeasonalMuteKey(event) : 'haru.seasonal.none.muted'),
    [event],
  );
  const [muted, setMuted] = useLocalStorage(muteKey, false);

  const toggleMuted = useCallback(() => {
    setMuted((prev) => !prev);
  }, [setMuted]);

  const enabled = event !== null && !muted;

  const resolveMiyo = useCallback(
    (defaultSrc: string, role?: MiyoRole) =>
      resolveSeasonalMiyo(defaultSrc, enabled ? event : null, role),
    [enabled, event],
  );

  const value = useMemo(
    () => ({ event, enabled, muted, toggleMuted, resolveMiyo }),
    [event, enabled, muted, toggleMuted, resolveMiyo],
  );

  return <SeasonalContext.Provider value={value}>{children}</SeasonalContext.Provider>;
}

export function useSeasonal() {
  return useContext(SeasonalContext);
}
