import { useEffect, useState } from 'react';
import { useSettings } from './settings';

export function useCurrencyRemoval() {
  const { base, targets, setTargets } = useSettings();
  const [lastRemoved, setLastRemoved] = useState<{
    code: string;
    index: number;
  } | null>(null);
  useEffect(() => {
    if (!lastRemoved) return;
    const timer = window.setTimeout(() => setLastRemoved(null), 6500);
    return () => window.clearTimeout(timer);
  }, [lastRemoved]);

  const remove = (code: string) => {
    const index = targets.indexOf(code);
    if (index < 0 || code === base) return;
    setLastRemoved({ code, index });
    setTargets(targets.filter((target) => target !== code));
  };
  const removed =
    lastRemoved &&
    lastRemoved.code !== base &&
    !targets.includes(lastRemoved.code)
      ? lastRemoved.code
      : null;
  const undo = () => {
    if (!lastRemoved || !removed) return;
    const restored = [...targets];
    restored.splice(lastRemoved.index, 0, removed);
    setTargets(restored);
    setLastRemoved(null);
  };
  return { removed, remove, undo };
}
