// Workbench mode state by qrylym99, 2026-12-14. Apache-2.0.
import { useEffect, useState } from 'react';
import { defaultMode, modeKey, parseMode, readCustomPresets, type WorkbenchMode } from './modeState';

export function useWorkbenchMode(scope: string) {
  const load = () => {
    try {
      return parseMode(localStorage.getItem(modeKey(scope)));
    } catch {
      return defaultMode();
    }
  };
  const [state, setState] = useState(load);
  const [customPresets, setCustomPresets] = useState(readCustomPresets);
  const [error, setError] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');
  useEffect(() => {
    setState(load());
  }, [scope]);
  useEffect(() => {
    const refresh = () => setCustomPresets(readCustomPresets());
    window.addEventListener('personal-workbench-presets', refresh);
    return () => window.removeEventListener('personal-workbench-presets', refresh);
  }, []);
  const update = (changes: Partial<WorkbenchMode>): boolean => {
    const next = { ...state, ...changes, configured: true };
    try {
      localStorage.setItem(modeKey(scope), JSON.stringify(next));
      setState(next);
      setError(false);
      return true;
    } catch {
      setError(true);
      return false;
    }
  };
  const openGoal = () => {
    setGoalDraft(state.goal);
    setGoalOpen(true);
  };
  return { state, update, error, customPresets, goalOpen, setGoalOpen, goalDraft, setGoalDraft, openGoal };
}
export type ModeController = ReturnType<typeof useWorkbenchMode>;
