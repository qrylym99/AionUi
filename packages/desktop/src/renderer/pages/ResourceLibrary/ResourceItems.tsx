// Resource cards by qrylym99, 2026-12-14. Apache-2.0.
import React, { useEffect, useRef, useState } from 'react';
import { Button, Checkbox, Dropdown, Menu, Tooltip } from '@arco-design/web-react';
import { ApplicationOne, Calendar, Checklist, FileText, More, Music, Picture, Star, Video } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import { fileExtension, type LibraryItem } from './libraryStore';
import styles from './Library.module.css';

const ResourcePreview: React.FC<{ item: LibraryItem }> = ({ item }) => {
  const [src, setSrc] = useState('');
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (item.kind !== 'image' || !item.path || !host.current) return;
    let cancelled = false;
    const load = async () => {
      try {
        const metadata = await ipcBridge.fs.getFileMetadata.invoke({ path: item.path! });
        if (metadata.size > 4 * 1024 * 1024) return;
        const value = await ipcBridge.fs.getImageBase64.invoke({ path: item.path! });
        if (!cancelled && value?.startsWith('data:image/')) setSrc(value);
      } catch {
        /* File-type cover remains usable if the original moved. */
      }
    };
    if (typeof IntersectionObserver === 'undefined') void load();
    else {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void load();
        }
      });
      observer.observe(host.current);
      return () => {
        cancelled = true;
        observer.disconnect();
      };
    }
    return () => {
      cancelled = true;
    };
  }, [item.path, item.kind]);
  const Icon =
    item.kind === 'space'
      ? item.spaceType === 'habits'
        ? Calendar
        : item.spaceType === 'planner'
          ? Checklist
          : ApplicationOne
      : item.kind === 'image'
        ? Picture
        : item.kind === 'video'
          ? Video
          : item.kind === 'audio'
            ? Music
            : FileText;
  return (
    <div ref={host} className={`${styles.preview} ${item.kind === 'space' ? styles.spacePreview : ''}`}>
      {src ? (
        <img src={src} alt='' loading='lazy' />
      ) : (
        <>
          <Icon size={item.kind === 'space' ? 38 : 32} strokeWidth={1.4} />
          {item.kind === 'space' && (
            <div className={styles.miniApp} aria-hidden='true'>
              <i />
              <i />
              <i />
            </div>
          )}
          {item.kind === 'note' && <span className={styles.noteExcerpt}>{item.content?.slice(0, 100)}</span>}
          {item.kind === 'document' && (
            <span className={styles.extension}>{fileExtension(item.path ?? item.name).toUpperCase()}</span>
          )}
        </>
      )}
    </div>
  );
};

const ResourceItems: React.FC<{
  items: LibraryItem[];
  view: 'grid' | 'list';
  selecting: boolean;
  selected: string[];
  onSelect: (id: string) => void;
  onOpen: (item: LibraryItem) => void;
  onAction: (action: string, item: LibraryItem) => void;
}> = ({ items, view, selecting, selected, onSelect, onOpen, onAction }) => {
  const { t, i18n } = useTranslation();
  return (
    <div className={view === 'grid' ? styles.grid : styles.list}>
      {items.map((item) => (
        <article className={`${styles.resource} ${selected.includes(item.id) ? styles.selected : ''}`} key={item.id}>
          {selecting && (
            <Checkbox
              className={styles.itemCheckbox}
              aria-label={t('guid.library.selectItem', { name: item.name })}
              checked={selected.includes(item.id)}
              onChange={() => onSelect(item.id)}
            />
          )}
          <Button
            type='text'
            className={styles.openResource}
            onClick={() => (selecting ? onSelect(item.id) : onOpen(item))}
            aria-label={t('guid.library.openItem', { name: item.name })}
          >
            <ResourcePreview item={item} />
            <span className={styles.resourceInfo}>
              <strong>{item.name}</strong>
              <span>
                {t(`guid.library.kind.${item.kind}`)}
                <span className={styles.dot}>·</span>
                {new Intl.DateTimeFormat(i18n.language, { month: 'short', day: 'numeric' }).format(item.updatedAt)}
              </span>
            </span>
          </Button>
          <div className={styles.itemActions}>
            {item.pinned && (
              <Tooltip content={t('guid.library.favorites')}>
                <Star size={14} theme='filled' />
              </Tooltip>
            )}
            <Dropdown
              trigger='click'
              position='br'
              droplist={
                <Menu onClickMenuItem={(action) => onAction(action, item)}>
                  <Menu.Item key='pin'>{t(item.pinned ? 'guid.library.unpin' : 'guid.library.pin')}</Menu.Item>
                  <Menu.Item key='rename'>{t('guid.library.rename')}</Menu.Item>
                  {item.path && <Menu.Item key='system'>{t('guid.library.openSystem')}</Menu.Item>}
                  <Menu.Item key='remove'>{t('guid.library.remove')}</Menu.Item>
                </Menu>
              }
            >
              <Button type='text' icon={<More />} aria-label={t('guid.library.itemMenu', { name: item.name })} />
            </Dropdown>
          </div>
        </article>
      ))}
    </div>
  );
};
export default ResourceItems;
