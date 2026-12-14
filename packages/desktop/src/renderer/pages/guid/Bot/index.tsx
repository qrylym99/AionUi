// Personal Bot chat by qrylym99, 2026-12-14. Apache-2.0.
import React, { Suspense, useState } from 'react';
import { Alert, Button, Drawer, Input, Select, Spin, Tooltip } from '@arco-design/web-react';
import { Robot, ListCheckbox, AlarmClock, Lightning, ArrowUp, Plus } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ipcBridge } from '@/common';
import { resolveLocaleKey } from '@/common/utils';
import { useModelProviderList } from '@/renderer/hooks/agent/useModelProviderList';
import { emitter } from '@/renderer/utils/emitter';
import { mutate } from 'swr';
import { BOT_ID, PROFILE_KEY, parseProfile, buildBotRules } from './botProfile';
import BotSettings from './BotSettings';
import BotLists from './BotLists';
import styles from './Bot.module.css';
import ReasoningEffortSelect from './ReasoningEffortSelect';
const Conversation = React.lazy(() => import('../../conversation'));
const ScheduledTasksPage = React.lazy(() => import('../../cron/ScheduledTasksPage'));
const CHAT_KEY = 'personal-workbench.bot.last-chat';

const BotPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const panel = params.get('tab') === 'jobs' ? 'jobs' : params.get('panel');
  const openPanel = (value?: string): void => {
    setParams(value ? { panel: value } : {});
  };
  const [profile, setProfile] = useState(() => {
    try {
      return parseProfile(localStorage.getItem(PROFILE_KEY));
    } catch {
      return parseProfile(null);
    }
  });
  const [task, setTask] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [modelKey, setModelKey] = useState('');
  const [effort, setEffort] = useState('');
  const { providers, getAvailableModels } = useModelProviderList();
  const choices = providers.flatMap((provider) =>
    getAvailableModels(provider).map((model) => ({ key: JSON.stringify([provider.id, model]), provider, model }))
  );
  const current = choices.find((item) => item.key === modelKey) ?? choices[0];
  const name = profile.name.trim() || t('guid.bot.title');
  const save = async (): Promise<boolean> => {
    if (!profile.name.trim()) {
      setError(t('guid.bot.nameRequired'));
      return false;
    }
    setBusy(true);
    setError('');
    try {
      const list = await ipcBridge.assistants.list.invoke();
      if (list.some((item) => item.id === BOT_ID))
        await ipcBridge.assistants.update.invoke({ id: BOT_ID, name: profile.name.trim(), avatar: profile.avatar });
      else {
        const engine = list.find((item) => item.agent?.type === 'aionrs');
        if (!engine) throw new Error(t('guid.bot.noEngine'));
        await ipcBridge.assistants.create.invoke({
          id: BOT_ID,
          name: profile.name.trim(),
          agent_id: engine.agent_id,
          avatar: profile.avatar,
        });
      }
      await ipcBridge.fs.writeAssistantRule.invoke({
        assistant_id: BOT_ID,
        locale: resolveLocaleKey(i18n.language),
        content: buildBotRules(profile),
      });
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      await mutate((key) => typeof key === 'string' && /assistant/i.test(key));
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      return false;
    } finally {
      setBusy(false);
    }
  };
  const send = async (text = task): Promise<void> => {
    if (busy || !text.trim()) return;
    if (!profile.name.trim()) {
      openPanel('settings');
      return;
    }
    if (!current) {
      setError(t('conversation.noModelConfigured'));
      return;
    }
    if (!(await save())) return;
    setBusy(true);
    try {
      const conversation = await ipcBridge.conversation.create.invoke({
        type: 'aionrs',
        name: text.trim().slice(0, 100),
        model: { ...current.provider, use_model: current.model },
        assistant: {
          id: BOT_ID,
          locale: resolveLocaleKey(i18n.language),
          conversation_overrides: { thought_level: effort || undefined },
        },
        extra: profile.workspace ? { workspace: profile.workspace, custom_workspace: true } : {},
      });
      if (!conversation?.id) throw new Error(t('conversation.createFailed'));
      sessionStorage.setItem(`aionrs_initial_message_${conversation.id}`, JSON.stringify({ input: text.trim() }));
      localStorage.setItem(CHAT_KEY, conversation.id);
      emitter.emit('chat.history.refresh');
      setTask('');
      navigate(`/bot/chat/${conversation.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };
  const avatar = profile.avatar ? (
    <img src={profile.avatar} alt={name} className={styles.avatarImage} />
  ) : (
    <Robot theme='outline' size={32} />
  );
  const title =
    panel === 'todo'
      ? t('guid.bot.todo')
      : panel === 'jobs'
        ? t('guid.bot.scheduled')
        : panel === 'automation'
          ? t('guid.bot.automation')
          : t('guid.bot.profile');
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Button
          type='text'
          className={styles.identity}
          onClick={() => openPanel('settings')}
          aria-label={t('guid.bot.editProfile')}
        >
          <span className={styles.smallAvatar}>{avatar}</span>
          <span>{name}</span>
        </Button>
        <div className={styles.toolbar}>
          <Tooltip content={t('conversation.welcome.newConversation')}>
            <Button
              type='text'
              shape='circle'
              aria-label={t('conversation.welcome.newConversation')}
              onClick={() => navigate('/bot')}
              icon={<Plus size={19} />}
            />
          </Tooltip>
          <Tooltip content={t('guid.bot.todo')}>
            <Button
              type='text'
              shape='circle'
              aria-label={t('guid.bot.todo')}
              onClick={() => openPanel('todo')}
              icon={<ListCheckbox size={19} />}
            />
          </Tooltip>
          <Tooltip content={t('guid.bot.scheduled')}>
            <Button
              type='text'
              shape='circle'
              aria-label={t('guid.bot.scheduled')}
              onClick={() => openPanel('jobs')}
              icon={<AlarmClock size={19} />}
            />
          </Tooltip>
          <Tooltip content={t('guid.bot.automation')}>
            <Button
              type='text'
              shape='circle'
              aria-label={t('guid.bot.automation')}
              onClick={() => openPanel('automation')}
              icon={<Lightning size={19} />}
            />
          </Tooltip>
        </div>
      </header>
      {error && panel !== 'settings' && <Alert type='error' content={error} closable onClose={() => setError('')} />}
      {id ? (
        <div className={styles.conversation}>
          <Suspense fallback={<Spin />}>
            <Conversation />
          </Suspense>
        </div>
      ) : (
        <>
          <main className={styles.empty}>
            <Button
              type='text'
              className={styles.heroAvatar}
              aria-label={t('guid.bot.editProfile')}
              onClick={() => openPanel('settings')}
            >
              {avatar}
            </Button>
            <h1>{name}</h1>
            <p>{t('guid.bot.chatWelcome')}</p>
            <Button
              type='text'
              onClick={() => {
                const last = localStorage.getItem(CHAT_KEY);
                if (last) navigate(`/bot/chat/${last}`);
              }}
            >
              {t('guid.bot.resumeChat')}
            </Button>
          </main>
          <footer className={styles.composerArea}>
            <div className={styles.composer}>
              <Input.TextArea
                aria-label={t('guid.bot.taskHint')}
                value={task}
                onChange={setTask}
                placeholder={t('guid.bot.taskHint')}
                autoSize={{ minRows: 1, maxRows: 6 }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
              <div className={styles.composerTools}>
                {current ? (
                  <Select
                    aria-label={t('conversation.welcome.selectModel')}
                    value={current.key}
                    onChange={setModelKey}
                    bordered={false}
                    className={styles.modelSelect}
                    options={choices.map((item) => ({
                      value: item.key,
                      label: `${item.provider.name} / ${item.model}`,
                    }))}
                  />
                ) : (
                  <Button type='text' onClick={() => navigate('/settings/model')}>
                    {t('guid.configureModels')}
                  </Button>
                )}
                <ReasoningEffortSelect value={effort} onChange={setEffort} />
                <Button
                  type='primary'
                  shape='circle'
                  loading={busy}
                  disabled={!task.trim()}
                  aria-label={t('common.send')}
                  onClick={() => void send()}
                  icon={<ArrowUp size={20} />}
                />
              </div>
            </div>
            <div className={styles.hint}>{t('guid.bot.enterHint')}</div>
          </footer>
        </>
      )}
      <Drawer
        title={title}
        visible={Boolean(panel)}
        width={panel === 'jobs' ? 'min(100vw, 1100px)' : 'min(100vw, 480px)'}
        footer={null}
        onCancel={() => openPanel()}
        unmountOnExit
      >
        {panel === 'settings' && (
          <BotSettings
            profile={profile}
            onChange={setProfile}
            busy={busy}
            error={error}
            onSave={async () => {
              if (await save()) openPanel();
            }}
          />
        )}
        {panel === 'jobs' && (
          <Suspense fallback={<Spin />}>
            <Alert type='info' content={t('guid.bot.jobsHint')} />
            <ScheduledTasksPage />
          </Suspense>
        )}
        {(panel === 'todo' || panel === 'automation') && (
          <BotLists
            key={panel}
            kind={panel}
            onRun={(text) => {
              openPanel();
              void send(text);
            }}
          />
        )}
      </Drawer>
    </div>
  );
};
export default BotPage;
