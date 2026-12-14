// Resource library regression tests by qrylym99, 2026-12-14. Apache-2.0.
import { describe, expect, it } from 'vitest';
import {
  importFiles,
  libraryStorageKey,
  localDateKey,
  parseLibrary,
  resourceKind,
} from '@/renderer/pages/ResourceLibrary/libraryStore';

describe('resource library storage', () => {
  it('classifies HTML as an interactive space and separates common media', () => {
    expect(['app.HTML', 'notes.md', 'photo.webp', 'movie.mp4', 'podcast.mp3'].map(resourceKind)).toEqual([
      'space',
      'document',
      'image',
      'video',
      'audio',
    ]);
  });
  it('deduplicates Windows paths across case and separators while preserving the original path', () => {
    const items = importFiles(
      [],
      ['D:\\Study\\Notes.md', 'd:/study/notes.md', '/home/Notes.md', '/home/notes.md'],
      1000
    );
    expect(items).toHaveLength(3);
    expect(items[0].path).toBe('D:\\Study\\Notes.md');
    expect(items[0].name).toBe('Notes.md');
  });
  it('round-trips saved app progress without changing document references', () => {
    const items = importFiles([], ['D:\\apps\\counter.html'], 1000);
    items[0].htmlStorage = { count: '42' };
    expect(parseLibrary(JSON.stringify({ version: 1, items })).items[0]).toMatchObject({
      path: 'D:\\apps\\counter.html',
      spaceType: 'html',
      htmlStorage: { count: '42' },
    });
  });
  it('rejects malformed and unknown-version libraries instead of discarding existing data', () => {
    expect(() => parseLibrary('{invalid')).toThrow();
    expect(() => parseLibrary('{"version":2,"items":[]}')).toThrow();
    expect(parseLibrary(null).items).toEqual([]);
  });
  it('rejects an app with an invalid task snapshot', () => {
    const items = importFiles([], ['app.html']);
    expect(() =>
      parseLibrary(
        JSON.stringify({ version: 1, items: [{ ...items[0], tasks: [{ id: 'task', text: 'hello', done: 'yes' }] }] })
      )
    ).toThrow();
  });
  it('keeps different users separate and uses local calendar dates for check-ins', () => {
    expect(libraryStorageKey('user-a')).not.toBe(libraryStorageKey('user-b'));
    expect(localDateKey(new Date(2026, 11, 14, 0, 5))).toBe('2026-12-14');
  });
});
