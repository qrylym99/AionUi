// Personal resource library by qrylym99, 2026-12-14. Apache-2.0.
export type ResourceKind = 'space' | 'note' | 'document' | 'image' | 'video' | 'audio' | 'other';
export type SpaceType = 'habits' | 'planner' | 'html';
export type LibraryTask = { id: string; text: string; done: boolean };
export type LibraryHabit = { id: string; text: string; days: string[] };
export type LibraryItem = {
  id: string;
  name: string;
  kind: ResourceKind;
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  path?: string;
  content?: string;
  spaceType?: SpaceType;
  tasks?: LibraryTask[];
  habits?: LibraryHabit[];
  htmlStorage?: Record<string, string>;
};
export type LibraryData = { version: 1; items: LibraryItem[] };
const kinds = new Set<ResourceKind>(['space', 'note', 'document', 'image', 'video', 'audio', 'other']);
export const MAX_ITEMS = 2000;
export const emptyLibrary = (): LibraryData => ({ version: 1, items: [] });
export const libraryStorageKey = (userId: string): string =>
  `personal-workbench.library.v1.${encodeURIComponent(userId)}`;

/** Reject damaged data rather than silently overwriting a user's library. */
export function parseLibrary(raw: string | null): LibraryData {
  if (!raw) return emptyLibrary();
  const data = JSON.parse(raw) as LibraryData;
  if (data?.version !== 1 || !Array.isArray(data.items) || data.items.length > MAX_ITEMS)
    throw new Error('invalid-library');
  const ids = new Set<string>();
  for (const item of data.items) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      ids.has(item.id) ||
      typeof item.name !== 'string' ||
      !kinds.has(item.kind) ||
      !Number.isFinite(item.createdAt) ||
      !Number.isFinite(item.updatedAt) ||
      typeof item.pinned !== 'boolean' ||
      (item.path !== undefined && typeof item.path !== 'string') ||
      (item.content !== undefined && (typeof item.content !== 'string' || item.content.length > 500000)) ||
      (item.kind === 'space' && !['habits', 'planner', 'html'].includes(item.spaceType ?? '')) ||
      (item.tasks !== undefined &&
        (!Array.isArray(item.tasks) ||
          item.tasks.some(
            (task) =>
              !task || typeof task.id !== 'string' || typeof task.text !== 'string' || typeof task.done !== 'boolean'
          ))) ||
      (item.habits !== undefined &&
        (!Array.isArray(item.habits) ||
          item.habits.some(
            (habit) =>
              !habit ||
              typeof habit.id !== 'string' ||
              typeof habit.text !== 'string' ||
              !Array.isArray(habit.days) ||
              habit.days.some((day) => typeof day !== 'string')
          ))) ||
      (item.htmlStorage !== undefined && !isHtmlStorage(item.htmlStorage))
    )
      throw new Error('invalid-library');
    ids.add(item.id);
  }
  return data;
}

export function isHtmlStorage(value: unknown): value is Record<string, string> {
  return Boolean(
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every((entry) => typeof entry === 'string') &&
    JSON.stringify(value).length <= 100000
  );
}

export const fileName = (path: string): string =>
  path
    .replace(/[\\/]+$/, '')
    .split(/[\\/]/)
    .at(-1) || path;
export const fileExtension = (name: string): string =>
  name.includes('.') ? name.split('.').at(-1)!.toLowerCase() : '';
export function resourceKind(path: string): ResourceKind {
  const ext = fileExtension(path);
  if (['html', 'htm'].includes(ext)) return 'space';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif', 'bmp'].includes(ext)) return 'image';
  if (['mp4', 'mov', 'webm', 'mkv', 'avi'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac'].includes(ext)) return 'audio';
  if (['pdf', 'md', 'txt', 'doc', 'docx', 'xlsx', 'xls', 'csv', 'ppt', 'pptx', 'json'].includes(ext)) return 'document';
  return 'other';
}
const pathIdentity = (path: string): string =>
  /^[a-z]:[\\/]|^\\\\/i.test(path) ? path.replace(/\\/g, '/').toLowerCase() : path;
/** Import references only: never copy, move, or delete the original file. */
export function importFiles(items: LibraryItem[], paths: string[], now = Date.now()): LibraryItem[] {
  const known = new Set(items.flatMap((item) => (item.path ? [pathIdentity(item.path)] : [])));
  const next = [...items];
  for (const path of paths) {
    if (!path.trim() || known.has(pathIdentity(path))) continue;
    if (next.length >= MAX_ITEMS) throw new Error('library-full');
    known.add(pathIdentity(path));
    const kind = resourceKind(path);
    next.push({
      id: crypto.randomUUID(),
      name: fileName(path),
      kind,
      path,
      createdAt: now,
      updatedAt: now,
      pinned: false,
      ...(kind === 'space' ? { spaceType: 'html' as const, htmlStorage: {} } : {}),
    });
  }
  return next;
}
export function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
