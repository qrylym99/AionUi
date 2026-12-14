// Mode controls by qrylym99, 2026-12-14. Apache-2.0.
import React from 'react';
import { Alert, Button, Input, Modal, Select, Tag, Tooltip } from '@arco-design/web-react';
import { Aiming, Light, Puzzle } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import useSWR from 'swr';
import { ipcBridge } from '@/common';
import type { ModeController } from './useWorkbenchMode';
import styles from './WorkbenchModes.module.css';

export const ModeMenu: React.FC<{ controller: ModeController }> = ({ controller }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: plugins = [] } = useSWR('workbench.enabled-extensions', () =>
    ipcBridge.extensions.getLoadedExtensions.invoke()
  );
  return (
    <div className={styles.menu}>
      <Button type='text' icon={<Aiming />} onClick={controller.openGoal}>
        <span className={styles.menuText}>
          <strong>{t('guid.modes.goal')}</strong>
          <small>{t('guid.modes.goalHint')}</small>
        </span>
      </Button>
      <Button
        type='text'
        icon={<Light />}
        onClick={() => controller.update({ mode: controller.state.mode === 'plan' ? 'chat' : 'plan' })}
      >
        <span className={styles.menuText}>
          <strong>{t('guid.modes.plan')}</strong>
          <small>{t(controller.state.mode === 'plan' ? 'guid.modes.disablePlan' : 'guid.modes.planHint')}</small>
        </span>
      </Button>
      <div className={styles.menuLabel}>{t('guid.modes.plugins')}</div>
      {plugins
        .filter((plugin) => plugin.enabled)
        .map((plugin) => (
          <Button
            type='text'
            key={plugin.name}
            icon={<Puzzle />}
            onClick={() =>
              controller.update({
                plugins: controller.state.plugins.includes(plugin.name)
                  ? controller.state.plugins.filter((name) => name !== plugin.name)
                  : [...controller.state.plugins, plugin.name],
              })
            }
          >
            <span className={styles.menuText}>
              <strong>{plugin.display_name || plugin.name}</strong>
              <small>
                {controller.state.plugins.includes(plugin.name) ? t('guid.modes.selected') : plugin.description}
              </small>
            </span>
          </Button>
        ))}
      <Button type='text' icon={<Puzzle />} onClick={() => void navigate('/settings/plugins')}>
        {t('guid.modes.managePlugins')}
      </Button>
    </div>
  );
};
export const ModeStatus: React.FC<{ controller: ModeController }> = ({ controller }) => {
  const { t } = useTranslation();
  const { state } = controller;
  return (
    <div className={styles.status}>
      <Tooltip content={t('guid.modes.presetHint')}>
        <Select
          size='mini'
          className={styles.presetSelect}
          aria-label={t('guid.modes.presets')}
          value={state.preset}
          onChange={(preset) => controller.update({ preset })}
          options={[
            ...['standard', 'ptc', 'minimal', 'creative'].map((value) => ({ value, label: t(`guid.modes.${value}`) })),
            ...controller.customPresets.map((entry) => ({ value: entry.id, label: entry.name })),
          ]}
        />
      </Tooltip>
      {state.mode === 'plan' && (
        <Tag
          closable
          onClose={() => {
            controller.update({ mode: 'chat' });
          }}
        >
          {t('guid.modes.plan')}
        </Tag>
      )}
      {state.mode === 'goal' && (
        <>
          <Button type='text' size='mini' onClick={controller.openGoal}>
            {t(state.paused ? 'guid.modes.goalPaused' : 'guid.modes.goalActive')}
          </Button>
          <Button type='text' size='mini' onClick={() => controller.update({ paused: !state.paused })}>
            {t(state.paused ? 'guid.modes.resume' : 'guid.modes.pause')}
          </Button>
        </>
      )}
      {!!state.plugins.length && <Tag>{t('guid.modes.selectedPlugins', { count: state.plugins.length })}</Tag>}
    </div>
  );
};
export const ModeDialogs: React.FC<{ controller: ModeController }> = ({ controller }) => {
  const { t } = useTranslation();
  return (
    <>
      {controller.error && <Alert type='error' content={t('guid.modes.saveError')} />}
      <Modal
        visible={controller.goalOpen}
        title={t('guid.modes.goal')}
        onCancel={() => controller.setGoalOpen(false)}
        okText={t('guid.modes.saveGoal')}
        okButtonProps={{ disabled: !controller.goalDraft.trim() }}
        onOk={() => {
          if (controller.update({ mode: 'goal', goal: controller.goalDraft.trim(), paused: false }))
            controller.setGoalOpen(false);
        }}
        footer={(cancel, ok) => (
          <div className='flex gap-8px justify-end'>
            <Button
              onClick={() => {
                if (controller.update({ mode: 'chat', goal: '', paused: true })) controller.setGoalOpen(false);
              }}
            >
              {t('guid.modes.endGoal')}
            </Button>
            {cancel}
            {ok}
          </div>
        )}
      >
        <p className='text-t-secondary text-13px leading-22px'>{t('guid.modes.goalDescription')}</p>
        <Input.TextArea
          value={controller.goalDraft}
          onChange={controller.setGoalDraft}
          maxLength={4000}
          autoSize={{ minRows: 5, maxRows: 12 }}
          placeholder={t('guid.modes.goalPlaceholder')}
          aria-label={t('guid.modes.goal')}
        />
      </Modal>
    </>
  );
};
