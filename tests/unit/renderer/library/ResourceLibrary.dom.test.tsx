// Resource library interaction tests by qrylym99, 2026-12-14. Apache-2.0.
import React from 'react';
import { fireEvent, render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ResourceLibrary from '@/renderer/pages/ResourceLibrary';
import LibrarySpacesSection from '@/renderer/pages/ResourceLibrary/LibrarySpacesSection';
import { libraryStorageKey, parseLibrary } from '@/renderer/pages/ResourceLibrary/libraryStore';
import { buildSpaceDocument } from '@/renderer/pages/ResourceLibrary/SpaceView';

const { picker, openSystem } = vi.hoisted(() => ({
  picker: vi.fn(),
  openSystem: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return { ...actual, Message: { success: vi.fn(), error: vi.fn() } };
});
vi.mock('@/common', () => ({
  ipcBridge: {
    dialog: { showOpen: { invoke: picker } },
    fs: {
      openSystem: { invoke: openSystem },
      getFileMetadata: { invoke: vi.fn().mockResolvedValue({ size: 5000000 }) },
    },
  },
}));
vi.mock('@/renderer/hooks/context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'library-test-user' } }) }));
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => React.useState(() => new URLSearchParams()),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en-US' } }) }));

describe('resource library', () => {
  beforeEach(() => {
    localStorage.clear();
    picker.mockReset();
    openSystem.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });
  it('shows one category row and immediately adds new apps to the permanent sidebar section', async () => {
    render(
      <>
        <LibrarySpacesSection collapsed={false} />
        <ResourceLibrary />
      </>
    );
    expect(screen.getAllByRole('button', { name: 'guid.library.all' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /guid.library.habitTracker/ }));
    fireEvent.change(screen.getByLabelText('guid.library.name'), { target: { value: 'Daily reading' } });
    fireEvent.click(screen.getByRole('button', { name: 'guid.library.save' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Daily reading' })).toBeInTheDocument());
    expect(screen.getAllByText('Daily reading')).toHaveLength(2);
  });

  it('creates a working plan space and restores its saved checklist after remount', async () => {
    const first = render(<ResourceLibrary />);
    fireEvent.click(screen.getByRole('button', { name: /guid.library.planChecklist/ }));
    fireEvent.change(screen.getByLabelText('guid.library.name'), { target: { value: 'Study plan' } });
    fireEvent.click(screen.getByRole('button', { name: 'guid.library.save' }));
    await waitFor(() => expect(screen.getByText('Study plan')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'guid.library.openItem' }));
    fireEvent.change(screen.getByLabelText('guid.library.addTask'), { target: { value: 'Read a chapter' } });
    fireEvent.click(screen.getByRole('button', { name: 'guid.library.add' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Read a chapter' }));
    expect(parseLibrary(localStorage.getItem(libraryStorageKey('library-test-user'))).items[0].tasks?.[0].done).toBe(
      true
    );
    first.unmount();
    render(<ResourceLibrary />);
    fireEvent.click(screen.getByRole('button', { name: 'guid.library.openItem' }));
    expect(screen.getByRole('checkbox', { name: 'Read a chapter' })).toBeChecked();
  });
  it('imports real file references and filters the library by category', async () => {
    picker.mockResolvedValue(['D:\\notes\\lesson.pdf', 'D:\\pictures\\cover.png']);
    render(<ResourceLibrary />);
    fireEvent.click(screen.getByRole('button', { name: 'guid.library.import' }));
    await waitFor(() => expect(screen.getByText('lesson.pdf')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /guid.library.images/ }));
    expect(screen.queryByText('lesson.pdf')).not.toBeInTheDocument();
    expect(screen.getByText('cover.png')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'guid.library.openItem' }));
    await waitFor(() =>
      expect(openSystem).toHaveBeenCalledWith({ file: { kind: 'local', path: 'D:\\pictures\\cover.png' } })
    );
  });
  it('preserves the old library when storage rejects a new space', async () => {
    render(<ResourceLibrary />);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    fireEvent.click(screen.getByRole('button', { name: /guid.library.habitTracker/ }));
    fireEvent.change(screen.getByLabelText('guid.library.name'), { target: { value: 'Not saved' } });
    fireEvent.click(screen.getByRole('button', { name: 'guid.library.save' }));
    expect(await screen.findByText('guid.library.saveError')).toBeInTheDocument();
    expect(localStorage.getItem(libraryStorageKey('library-test-user'))).toBeNull();
  });
  it('provides isolated persistent localStorage to imported HTML without leaking host data', () => {
    const source = buildSpaceDocument('<h1>App</h1>', { counter: '4', unsafe: '</script><script>bad()</script>' });
    const script = source.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    const host = { localStorage: { secret: 'host-only' } };
    const appWindow = {};
    const postMessage = vi.fn();
    new Function('window', 'parent', script!)(appWindow, { postMessage });
    const storage = (appWindow as { localStorage: Storage }).localStorage;
    expect(storage.getItem('counter')).toBe('4');
    storage.setItem('counter', '5');
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'personal-library-storage', value: expect.objectContaining({ counter: '5' }) }),
      '*'
    );
    expect(storage.getItem('secret')).toBeNull();
    expect(host.localStorage.secret).toBe('host-only');
  });
});
