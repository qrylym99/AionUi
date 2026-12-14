// Personal resource library by qrylym99, 2026-12-14. Apache-2.0.
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Drawer,
  Dropdown,
  Empty,
  Input,
  Menu,
  Message,
  Modal,
  Select,
  Tooltip,
} from '@arco-design/web-react';
import {
  AllApplication,
  ApplicationOne,
  Bookshelf,
  Calendar,
  Checklist,
  FileText,
  List,
  Music,
  Picture,
  Plus,
  Search,
  Star,
  UploadOne,
  Video,
} from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ipcBridge } from '@/common';
import { useAuth } from '@/renderer/hooks/context/AuthContext';
import { importFiles, libraryStorageKey, MAX_ITEMS, type LibraryItem, type SpaceType } from './libraryStore';
import { useLibrary } from './useLibrary';
import ResourceItems from './ResourceItems';
import SpaceView from './SpaceView';
import styles from './Library.module.css';

type Category = 'all' | 'spaces' | 'documents' | 'images' | 'videos' | 'audio' | 'favorites';
const categories: { key: Category; icon: typeof Bookshelf }[] = [
  { key: 'all', icon: Bookshelf },
  { key: 'spaces', icon: ApplicationOne },
  { key: 'documents', icon: FileText },
  { key: 'images', icon: Picture },
  { key: 'videos', icon: Video },
  { key: 'audio', icon: Music },
  { key: 'favorites', icon: Star },
];
const matchesCategory = (item: LibraryItem, category: Category): boolean =>
  category === 'all'
    ? true
    : category === 'spaces'
      ? item.kind === 'space'
      : category === 'documents'
        ? ['document', 'note', 'other'].includes(item.kind)
        : category === 'images'
          ? item.kind === 'image'
          : category === 'videos'
            ? item.kind === 'video'
            : category === 'audio'
              ? item.kind === 'audio'
              : item.pinned;

const LibraryContent: React.FC<{ userId: string }> = ({ userId }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const library = useLibrary(libraryStorageKey(userId));
  const [params, setParams] = useSearchParams();
  const category: Category = categories.some((entry) => entry.key === params.get('category'))
    ? (params.get('category') as Category)
    : 'all';
  const setCategory = (value: Category) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('category', value);
      return next;
    });
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [sort, setSort] = useState('recent');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const spaceId = params.get('space');
  const setSpaceId = (value: string | null) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set('space', value);
      else next.delete('space');
      return next;
    });
  const [editing, setEditing] = useState<LibraryItem | 'note' | 'space' | null>(null);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');
  const [spaceType, setSpaceType] = useState<SpaceType>('habits');
  const shown = useMemo(
    () =>
      library.items
        .filter(
          (item) =>
            matchesCategory(item, category) &&
            `${item.name} ${item.path ?? ''} ${item.kind === 'note' ? (item.content ?? '') : ''}`
              .toLocaleLowerCase()
              .includes(query.toLocaleLowerCase().trim())
        )
        .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt)),
    [library.items, category, sort, query]
  );
  const openSpace = library.items.find((item) => item.id === spaceId);
  const blocked = library.loadError;
  const startEditor = (value: LibraryItem | 'note' | 'space', template?: SpaceType) => {
    setEditing(value);
    setName(typeof value === 'object' ? value.name : '');
    setContent(typeof value === 'object' ? (value.content ?? '') : '');
    setSpaceType(template ?? 'habits');
  };
  const saveEditor = () => {
    if (!name.trim() || !editing) return;
    const now = Date.now();
    const success = library.update((items) => {
      if (typeof editing === 'object')
        return items.map((item) =>
          item.id === editing.id
            ? { ...item, name: name.trim(), ...(item.kind === 'note' ? { content } : {}), updatedAt: now }
            : item
        );
      if (items.length >= MAX_ITEMS) throw new Error('library-full');
      return [
        ...items,
        {
          id: crypto.randomUUID(),
          name: name.trim(),
          kind: editing,
          createdAt: now,
          updatedAt: now,
          pinned: false,
          ...(editing === 'note' ? { content } : { spaceType, tasks: [], habits: [] }),
        },
      ];
    });
    if (success) setEditing(null);
  };
  const closeEditor = () => {
    const originalName = typeof editing === 'object' && editing ? editing.name : '';
    const originalContent = typeof editing === 'object' && editing ? (editing.content ?? '') : '';
    if (name !== originalName || content !== originalContent)
      Modal.confirm({
        title: t('guid.library.discardTitle'),
        content: t('guid.library.discardHint'),
        onOk: () => setEditing(null),
      });
    else setEditing(null);
  };
  const importResources = async () => {
    if (busy || blocked) return;
    setBusy(true);
    try {
      const paths = await ipcBridge.dialog.showOpen.invoke({ properties: ['openFile', 'multiSelections'] });
      if (paths?.length) {
        if (library.update((items) => importFiles(items, paths))) Message.success(t('guid.library.imported'));
      }
    } catch {
      Message.error(t('guid.library.importError'));
    } finally {
      setBusy(false);
    }
  };
  const remove = (ids: string[]) =>
    Modal.confirm({
      title: t('guid.library.removeTitle'),
      content: t('guid.library.removeHint'),
      onOk: () => {
        if (library.update((items) => items.filter((item) => !ids.includes(item.id)))) {
          setSelected([]);
          if (spaceId && ids.includes(spaceId)) setSpaceId(null);
        }
      },
    });
  const open = async (item: LibraryItem) => {
    if (item.kind === 'space') {
      setSpaceId(item.id);
      return;
    }
    if (item.kind === 'note') {
      startEditor(item);
      return;
    }
    try {
      if (item.path) await ipcBridge.fs.openSystem.invoke({ file: { kind: 'local', path: item.path } });
    } catch {
      Message.error(t('guid.library.openError'));
    }
  };
  const action = (key: string, item: LibraryItem) => {
    if (key === 'pin')
      library.update((items) =>
        items.map((entry) => (entry.id === item.id ? { ...entry, pinned: !entry.pinned } : entry))
      );
    if (key === 'rename') startEditor(item);
    if (key === 'remove') remove([item.id]);
    if (key === 'system' && item.path)
      void ipcBridge.fs.openSystem
        .invoke({ file: { kind: 'local', path: item.path } })
        .catch(() => Message.error(t('guid.library.openError')));
  };
  const askAi = () => {
    void navigate('/guid', { state: { prefillPrompt: t('guid.library.createPrompt'), focusPrefill: true } });
  };
  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>{t('guid.library.yourCollection')}</span>
            <h1>{t(category === 'all' ? 'guid.library.title' : `guid.library.${category}`)}</h1>
          </div>
          <div className={styles.headerActions}>
            <Input
              className={styles.search}
              prefix={<Search size={16} />}
              allowClear
              value={query}
              onChange={setQuery}
              aria-label={t('guid.library.search')}
              placeholder={t('guid.library.search')}
            />
            <Dropdown
              trigger='click'
              position='br'
              droplist={
                <Menu
                  onClickMenuItem={(key) => {
                    if (key === 'import') void importResources();
                    if (key === 'note') startEditor('note');
                    if (key === 'space') startEditor('space');
                    if (key === 'ai') askAi();
                  }}
                >
                  <Menu.Item key='import'>{t('guid.library.import')}</Menu.Item>
                  <Menu.Item key='note'>{t('guid.library.newNote')}</Menu.Item>
                  <Menu.Item key='space'>{t('guid.library.newSpace')}</Menu.Item>
                  <Menu.Item key='ai'>{t('guid.library.createWithAi')}</Menu.Item>
                </Menu>
              }
            >
              <Button type='primary' icon={<Plus />} disabled={blocked} loading={busy}>
                {t('guid.library.create')}
              </Button>
            </Dropdown>
          </div>
        </header>
        {(library.loadError || library.saveError) && (
          <Alert
            type='error'
            className='mb-16px'
            content={t(library.loadError ? 'guid.library.loadError' : 'guid.library.saveError')}
          />
        )}
        <div className={styles.toolbar}>
          <nav className={styles.scopeTabs} aria-label={t('guid.library.categories')}>
            {categories.map(({ key }) => (
              <Button
                key={key}
                type='text'
                className={category === key ? styles.activeTab : ''}
                onClick={() => {
                  setCategory(key);
                  setSelected([]);
                }}
              >
                {t(`guid.library.${key}`)}
              </Button>
            ))}
          </nav>
          <div className={styles.viewTools}>
            <Select
              size='small'
              value={sort}
              onChange={setSort}
              aria-label={t('guid.library.sort')}
              options={[
                { value: 'recent', label: t('guid.library.sortRecent') },
                { value: 'name', label: t('guid.library.sortName') },
              ]}
            />
            <Tooltip content={t('guid.library.grid')}>
              <Button
                type='text'
                aria-label={t('guid.library.grid')}
                aria-pressed={view === 'grid'}
                icon={<AllApplication />}
                onClick={() => setView('grid')}
                className={view === 'grid' ? styles.activeView : ''}
              />
            </Tooltip>
            <Tooltip content={t('guid.library.list')}>
              <Button
                type='text'
                aria-label={t('guid.library.list')}
                aria-pressed={view === 'list'}
                icon={<List />}
                onClick={() => setView('list')}
                className={view === 'list' ? styles.activeView : ''}
              />
            </Tooltip>
            <Button
              type='text'
              onClick={() => {
                setSelecting(!selecting);
                setSelected([]);
              }}
              disabled={blocked}
            >
              {t(selecting ? 'guid.library.done' : 'guid.library.select')}
            </Button>
          </div>
        </div>
        <div className={styles.scrollContent}>
          {!query && (category === 'all' || category === 'spaces') && (
            <section className={styles.templates}>
              <div className={styles.sectionHeading}>
                <h2>{t('guid.library.startWithSpace')}</h2>
                <span>{t('guid.library.spacesHint')}</span>
              </div>
              <div className={styles.templateGrid}>
                <Button
                  disabled={blocked}
                  type='text'
                  className={styles.templateCard}
                  onClick={() => startEditor('space', 'habits')}
                >
                  <div className={styles.templateArt}>
                    <Calendar size={30} />
                    <div className={styles.calendarMarks} aria-hidden='true'>
                      {Array.from({ length: 14 }, (_, i) => (
                        <i key={i} />
                      ))}
                    </div>
                  </div>
                  <strong>{t('guid.library.habitTracker')}</strong>
                  <span>{t('guid.library.habitHint')}</span>
                </Button>
                <Button
                  disabled={blocked}
                  type='text'
                  className={styles.templateCard}
                  onClick={() => startEditor('space', 'planner')}
                >
                  <div className={styles.templateArt}>
                    <Checklist size={30} />
                    <div className={styles.paperLines} aria-hidden='true'>
                      <i />
                      <i />
                      <i />
                    </div>
                  </div>
                  <strong>{t('guid.library.planChecklist')}</strong>
                  <span>{t('guid.library.planHint')}</span>
                </Button>
                <Button disabled={blocked} type='text' className={styles.templateCard} onClick={askAi}>
                  <div className={styles.templateArt}>
                    <ApplicationOne size={38} />
                    <span className={styles.codeMark} aria-hidden='true'>
                      &lt;/&gt;
                    </span>
                  </div>
                  <strong>{t('guid.library.freeCreate')}</strong>
                  <span>{t('guid.library.freeHint')}</span>
                </Button>
              </div>
            </section>
          )}
          <section className={styles.resourcesSection}>
            <div className={styles.sectionHeading}>
              <h2>{t('guid.library.itemCount', { count: shown.length })}</h2>
              {selecting && (
                <div className='flex gap-8px'>
                  <Button size='small' onClick={() => setSelected(shown.map((item) => item.id))}>
                    {t('guid.library.selectAll')}
                  </Button>
                  <Button size='small' status='danger' disabled={!selected.length} onClick={() => remove(selected)}>
                    {t('guid.library.removeSelected', { count: selected.length })}
                  </Button>
                </div>
              )}
            </div>
            {!shown.length ? (
              <div className={styles.emptyState}>
                <Empty
                  icon={<Bookshelf size={42} strokeWidth={1.2} />}
                  description={
                    <div>
                      <h3>{t(query ? 'guid.library.noResults' : 'guid.library.emptyTitle')}</h3>
                      <p>{t(query ? 'guid.library.searchHint' : 'guid.library.emptyHint')}</p>
                    </div>
                  }
                />
                {!query && (
                  <Button disabled={blocked} icon={<UploadOne />} onClick={() => void importResources()}>
                    {t('guid.library.import')}
                  </Button>
                )}
              </div>
            ) : (
              <ResourceItems
                items={shown}
                view={view}
                selecting={selecting}
                selected={selected}
                onSelect={(id) =>
                  setSelected((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]))
                }
                onOpen={(item) => void open(item)}
                onAction={action}
              />
            )}
          </section>
        </div>
        <p className={styles.libraryHint}>{t('guid.library.localHint')}</p>
      </main>
      <Modal
        visible={editing !== null}
        title={t(
          editing === 'space'
            ? 'guid.library.newSpace'
            : editing === 'note'
              ? 'guid.library.newNote'
              : 'guid.library.edit'
        )}
        onCancel={closeEditor}
        okText={t('guid.library.save')}
        onOk={saveEditor}
        okButtonProps={{ disabled: !name.trim() || blocked }}
        style={{ width: 640 }}
        unmountOnExit
      >
        <label className={styles.fieldLabel} htmlFor='library-name'>
          {t('guid.library.name')}
        </label>
        <Input id='library-name' value={name} onChange={setName} maxLength={120} autoFocus />
        {editing === 'space' && (
          <>
            <div className={styles.fieldLabel}>{t('guid.library.spaceType')}</div>
            <Select
              value={spaceType}
              onChange={setSpaceType}
              options={[
                { value: 'habits', label: t('guid.library.habitTracker') },
                { value: 'planner', label: t('guid.library.planChecklist') },
              ]}
            />
          </>
        )}
        {(editing === 'note' || (typeof editing === 'object' && editing?.kind === 'note')) && (
          <>
            <label className={styles.fieldLabel} htmlFor='library-note'>
              {t('guid.library.noteContent')}
            </label>
            <Input.TextArea
              id='library-note'
              value={content}
              onChange={setContent}
              maxLength={500000}
              autoSize={{ minRows: 12, maxRows: 22 }}
              placeholder={t('guid.library.noteHint')}
            />
          </>
        )}
      </Modal>
      <Drawer
        visible={Boolean(openSpace)}
        title={openSpace?.name}
        width='90%'
        footer={null}
        unmountOnExit
        onCancel={() => setSpaceId(null)}
      >
        {openSpace && (
          <SpaceView
            key={openSpace.id}
            item={openSpace}
            onUpdate={(changes) =>
              library.update((items) =>
                items.map((item) => (item.id === openSpace.id ? { ...item, ...changes, updatedAt: Date.now() } : item))
              )
            }
          />
        )}
        {library.saveError && <Alert type='error' content={t('guid.library.saveError')} />}
      </Drawer>
    </div>
  );
};
const ResourceLibrary: React.FC = () => {
  const { user } = useAuth();
  return <LibraryContent key={user?.id ?? 'desktop'} userId={user?.id ?? 'desktop'} />;
};
export default ResourceLibrary;
