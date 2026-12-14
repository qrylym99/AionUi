// Interactive spaces by qrylym99, 2026-12-14. Apache-2.0.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Empty, Input, Spin, Tooltip } from '@arco-design/web-react';
import { CheckOne, Delete, Plus } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import { isHtmlStorage, localDateKey, type LibraryItem } from './libraryStore';
import styles from './Library.module.css';

/** A sandboxed HTML app gets its own persisted localStorage, never the host's. */
export function buildSpaceDocument(html: string, storage: Record<string, string>): string {
  const encoded = JSON.stringify(storage).replace(/</g, '\\u003c');
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<script>(()=>{let data=Object.assign(Object.create(null),${encoded});const publish=()=>parent.postMessage({type:'personal-library-storage',value:data},'*');const store={getItem:k=>Object.prototype.hasOwnProperty.call(data,String(k))?data[String(k)]:null,setItem:(k,v)=>{data[String(k)]=String(v);publish()},removeItem:k=>{delete data[String(k)];publish()},clear:()=>{data=Object.create(null);publish()},key:i=>Object.keys(data)[i]??null,get length(){return Object.keys(data).length}};Object.defineProperty(window,'localStorage',{value:store});})();</script>${html}`;
}

const HtmlSpace: React.FC<{ item: LibraryItem; onUpdate: (changes: Partial<LibraryItem>) => boolean }> = ({
  item,
  onUpdate,
}) => {
  const { t } = useTranslation();
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const initialStorage = useRef(item.htmlStorage ?? {});
  const updateRef = useRef(onUpdate);
  updateRef.current = onUpdate;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (!item.path) throw new Error('missing-file');
        const metadata = await ipcBridge.fs.getFileMetadata.invoke({ path: item.path });
        if (metadata.size > 2 * 1024 * 1024) throw new Error('oversized-file');
        const content = await ipcBridge.fs.readFile.invoke({ path: item.path });
        if (content === null || content.length > 2000000) throw new Error('invalid-file');
        if (!cancelled) setHtml(content);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item.path]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data?.type !== 'personal-library-storage') return;
      if (isHtmlStorage(event.data.value)) updateRef.current({ htmlStorage: event.data.value });
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  const source = useMemo(() => (html === null ? '' : buildSpaceDocument(html, initialStorage.current)), [html]);
  if (error) return <Alert type='error' content={t('guid.library.htmlError')} />;
  if (html === null) return <Spin />;
  return (
    <div className={styles.htmlShell}>
      <div className={styles.appHint}>{t('guid.library.htmlHint')}</div>
      <iframe ref={frame} title={item.name} srcDoc={source} sandbox='allow-scripts' className={styles.appFrame} />
    </div>
  );
};

const SpaceView: React.FC<{ item: LibraryItem; onUpdate: (changes: Partial<LibraryItem>) => boolean }> = ({
  item,
  onUpdate,
}) => {
  const { t, i18n } = useTranslation();
  const [draft, setDraft] = useState('');
  if (item.spaceType === 'html') return <HtmlSpace item={item} onUpdate={onUpdate} />;
  const isHabit = item.spaceType === 'habits';
  const tasks = item.tasks ?? [];
  const habits = item.habits ?? [];
  const today = localDateKey();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + index);
    return date;
  });
  const completed = isHabit
    ? habits.filter((habit) => habit.days.includes(today)).length
    : tasks.filter((task) => task.done).length;
  const total = isHabit ? habits.length : tasks.length;
  const add = () => {
    if (!draft.trim() || total >= 200) return;
    const entry = { id: crypto.randomUUID(), text: draft.trim() };
    if (
      onUpdate(
        isHabit ? { habits: [...habits, { ...entry, days: [] }] } : { tasks: [...tasks, { ...entry, done: false }] }
      )
    )
      setDraft('');
  };
  return (
    <div className={styles.spaceApp}>
      <div className={styles.spaceIntro}>
        <span className={styles.eyebrow}>
          {t(isHabit ? 'guid.library.habitTracker' : 'guid.library.planChecklist')}
        </span>
        <h2>{item.name}</h2>
        <p>{t('guid.library.progress', { completed, total })}</p>
        <div className={styles.progressTrack}>
          <div className={styles.progressFill} style={{ width: `${total ? (completed / total) * 100 : 0}%` }} />
        </div>
      </div>
      <div className={styles.addLine}>
        <Input
          value={draft}
          onChange={setDraft}
          maxLength={300}
          onPressEnter={add}
          aria-label={t(isHabit ? 'guid.library.addHabit' : 'guid.library.addTask')}
          placeholder={t(isHabit ? 'guid.library.addHabit' : 'guid.library.addTask')}
        />
        <Button type='primary' icon={<Plus />} disabled={!draft.trim() || total >= 200} onClick={add}>
          {t('guid.library.add')}
        </Button>
      </div>
      {!total && <Empty description={t('guid.library.appEmpty')} />}
      {isHabit ? (
        <div className={styles.habitTable}>
          {!!habits.length && (
            <div className={styles.habitRow}>
              <span />
              {days.map((day) => (
                <span className={styles.dayLabel} key={localDateKey(day)}>
                  {new Intl.DateTimeFormat(i18n.language, { weekday: 'narrow' }).format(day)}
                  <small>{day.getDate()}</small>
                </span>
              ))}
              <span />
            </div>
          )}
          {habits.map((habit) => (
            <div className={styles.habitRow} key={habit.id}>
              <span className={styles.habitName}>{habit.text}</span>
              {days.map((day) => {
                const key = localDateKey(day);
                const checked = habit.days.includes(key);
                return (
                  <Tooltip key={key} content={key}>
                    <Button
                      className={styles.dayButton}
                      type={checked ? 'primary' : 'secondary'}
                      aria-label={t('guid.library.checkInFor', { name: habit.text, date: key })}
                      aria-pressed={checked}
                      icon={checked ? <CheckOne /> : undefined}
                      onClick={() =>
                        onUpdate({
                          habits: habits.map((entry) =>
                            entry.id === habit.id
                              ? {
                                  ...entry,
                                  days: checked ? entry.days.filter((value) => value !== key) : [...entry.days, key],
                                }
                              : entry
                          ),
                        })
                      }
                    />
                  </Tooltip>
                );
              })}
              <Button
                type='text'
                icon={<Delete />}
                aria-label={t('guid.library.remove')}
                onClick={() => onUpdate({ habits: habits.filter((entry) => entry.id !== habit.id) })}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.taskList}>
          {tasks.map((task) => (
            <div className={styles.taskRow} key={task.id}>
              <Checkbox
                checked={task.done}
                onChange={(done) =>
                  onUpdate({ tasks: tasks.map((entry) => (entry.id === task.id ? { ...entry, done } : entry)) })
                }
              >
                <span className={task.done ? styles.completed : undefined}>{task.text}</span>
              </Checkbox>
              <Button
                type='text'
                icon={<Delete />}
                aria-label={t('guid.library.remove')}
                onClick={() => onUpdate({ tasks: tasks.filter((entry) => entry.id !== task.id) })}
              />
            </div>
          ))}
        </div>
      )}
      <p className={styles.appHint}>{t('guid.library.autoSaved')}</p>
    </div>
  );
};
export default SpaceView;
