// Personal resource library by qrylym99, 2026-12-14. Apache-2.0.
import { useCallback, useEffect, useRef, useState } from 'react';
import { emptyLibrary, parseLibrary, type LibraryData, type LibraryItem } from './libraryStore';

export function useLibrary(storageKey: string) {
  const load = () => {
    try {
      return { data: parseLibrary(localStorage.getItem(storageKey)), error: false };
    } catch {
      return { data: emptyLibrary(), error: true };
    }
  };
  const [state, setState] = useState(load);
  const current = useRef(state);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      const next = load();
      current.current = next;
      setState(next);
    };
    const onLibraryUpdate = (event: Event) => {
      if ((event as CustomEvent<string>).detail === storageKey) {
        const next = load();
        current.current = next;
        setState(next);
      }
    };
    const next = load();
    current.current = next;
    setState(next);
    window.addEventListener('personal-library-updated', onLibraryUpdate);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('personal-library-updated', onLibraryUpdate);
    };
  }, [storageKey]);
  const update = useCallback(
    (change: (items: LibraryItem[]) => LibraryItem[]): boolean => {
      if (current.current.error) return false;
      try {
        const next: LibraryData = { version: 1, items: change(current.current.data.items) };
        const encoded = JSON.stringify(next);
        parseLibrary(encoded);
        localStorage.setItem(storageKey, encoded);
        const snapshot = { data: next, error: false };
        current.current = snapshot;
        setState(snapshot);
        setSaveError(false);
        window.dispatchEvent(new CustomEvent('personal-library-updated', { detail: storageKey }));
        return true;
      } catch {
        setSaveError(true);
        return false;
      }
    },
    [storageKey]
  );
  return { items: state.data.items, loadError: state.error, saveError, update };
}
