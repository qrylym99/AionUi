// Local task lists by qrylym99, 2026-12-14. Apache-2.0.
import React, { useState } from 'react';
import { Alert, Button, Checkbox, Empty, Input } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import styles from './Bot.module.css';
type Item = { id: string; text: string; done: boolean };
const BotLists: React.FC<{ kind: 'todo' | 'automation'; onRun: (text: string) => void }> = ({ kind, onRun }) => {
  const { t } = useTranslation();
  const key = `personal-workbench.bot.${kind}`;
  const [items, setItems] = useState<Item[]>(() => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(value)
        ? value
            .filter((item): item is Item =>
              Boolean(
                item && typeof item.id === 'string' && typeof item.text === 'string' && typeof item.done === 'boolean'
              )
            )
            .slice(0, 200)
        : [];
    } catch {
      return [];
    }
  });
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const update = (next: Item[]): boolean => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setItems(next);
      setError('');
      return true;
    } catch {
      setError(t('guid.bot.listSaveError'));
      return false;
    }
  };
  return (
    <div>
      {error && <Alert type='error' content={error} />}
      {kind === 'automation' && <Alert type='info' content={t('guid.bot.automationHint')} className='mb-16px' />}
      <Input.TextArea value={draft} maxLength={2000} onChange={setDraft} placeholder={t('guid.bot.listPlaceholder')} />
      <Button
        type='primary'
        className='mt-12px mb-20px'
        disabled={!draft.trim() || items.length >= 200}
        onClick={() => {
          if (update([...items, { id: crypto.randomUUID(), text: draft.trim(), done: false }])) setDraft('');
        }}
      >
        {t('guid.bot.addTask')}
      </Button>
      {!items.length && <Empty />}
      {items.map((item) => (
        <div className={styles.listItem} key={item.id}>
          {kind === 'todo' && (
            <Checkbox
              checked={item.done}
              onChange={(done) => update(items.map((entry) => (entry.id === item.id ? { ...entry, done } : entry)))}
            />
          )}
          <span className={item.done ? styles.completed : styles.itemText}>{item.text}</span>
          {kind === 'automation' && (
            <Button size='small' onClick={() => onRun(item.text)}>
              {t('guid.bot.runTask')}
            </Button>
          )}
          <Button type='text' size='small' onClick={() => update(items.filter((entry) => entry.id !== item.id))}>
            {t('common.delete')}
          </Button>
        </div>
      ))}
    </div>
  );
};
export default BotLists;
