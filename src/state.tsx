import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Lang } from './core/format';
import { addSplit, type Split } from './core/history';
import { makeT, type T } from './core/i18n';
import type { Segment, SplitMode } from './core/plan';
import type { PresetId } from './core/presets';
import { countSplit, remainingToday, type Quota } from './core/quota';
import { deleteImports, deleteSplit, isPreview } from './native/cutter';
import { readPro, watchPurchases } from './native/store';
import type { Video } from './native/types';

type Saved = { lang: Lang | null; pro: boolean; quota: Quota | null; splits: Split[] };
export type Job = { video: Video; presetId: PresetId; mode: SplitMode; segments: Segment[] };

type App = {
  t: T; lang: Lang; setLang: (l: Lang) => void;
  pro: boolean; setPro: (p: boolean) => void;
  remaining: number;
  splits: Split[];
  video: Video | null; setVideo: (v: Video | null) => void;
  job: Job | null; setJob: (j: Job | null) => void;
  finishSplit: (s: Omit<Split, 'pro'>) => void;
  removeSplit: (id: string) => Promise<void>;
};

const KEY = 'splity';
const initial: Saved = { lang: null, pro: false, quota: null, splits: [] };
const deviceLang: Lang = getLocales()[0]?.languageCode === 'en' ? 'en' : 'fr';
const Context = createContext<App | null>(null);

export function useApp(): App {
  const app = useContext(Context);
  if (!app) throw new Error('useApp must be used inside AppProvider');
  return app;
}

export function AppProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [video, setVideoState] = useState<Video | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const latest = useRef(initial);

  const update = useCallback((change: Partial<Saved>) => {
    latest.current = { ...latest.current, ...change };
    setSaved(latest.current);
    // The preview's clips point to a file that is gone after a reload, so nothing is kept there.
    if (!isPreview) AsyncStorage.setItem(KEY, JSON.stringify(latest.current)).catch(() => {});
  }, []);

  useEffect(() => {
    let stop = () => {};
    let mounted = true;
    (async () => {
      try {
        const text = isPreview ? null : await AsyncStorage.getItem(KEY);
        if (text) latest.current = { ...initial, ...JSON.parse(text) };
      } catch {}
      if (!mounted) return;
      setSaved(latest.current);
      onReady();
      try { deleteImports(); } catch {}
      stop = watchPurchases(() => update({ pro: true }));
      // Offline, the last known status stays.
      readPro().then((pro) => update({ pro })).catch(() => {});
    })();
    return () => { mounted = false; stop(); };
  }, [onReady, update]);

  const lang = saved?.lang ?? deviceLang;
  const app = useMemo<App | null>(() => saved && {
    t: makeT(lang), lang,
    setLang: (l) => update({ lang: l }),
    pro: saved.pro,
    setPro: (pro) => update({ pro }),
    remaining: remainingToday(saved.quota, new Date()),
    splits: saved.splits,
    video,
    setVideo: (v) => {
      setVideoState(v);
      try { deleteImports(v?.uri); } catch {}
    },
    job, setJob,
    finishSplit: (s) => {
      const { splits, removed } = addSplit(latest.current.splits, { ...s, pro: latest.current.pro });
      update({ splits, quota: countSplit(latest.current.quota, new Date()) });
      removed.forEach((r) => deleteSplit(r.id).catch(() => {}));
    },
    removeSplit: async (id) => {
      await deleteSplit(id);
      update({ splits: latest.current.splits.filter((s) => s.id !== id) });
    },
  }, [saved, lang, video, job, update]);

  return app && <Context.Provider value={app}>{children}</Context.Provider>;
}
