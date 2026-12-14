// Plugin and preset settings by qrylym99, 2026-12-14. Apache-2.0.
import React, { useEffect, useState } from 'react';
import { Alert, Button, Empty, Input, Message, Modal, Spin, Switch, Tabs, Tag } from '@arco-design/web-react';
import { Plus, Puzzle, Refresh, SettingConfig, AllApplication, Code, Terminal, MagicHat, Info } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import useSWR, { mutate } from 'swr';
import { ipcBridge } from '@/common';
import SettingsPageWrapper from '../components/SettingsPageWrapper';
import SettingsPageHeader from '../components/SettingsPageHeader';
import {
  PRESETS_KEY,
  modeKey,
  parseMode,
  readCustomPresets,
  type CustomPreset,
} from '@/renderer/components/chat/SendBox/WorkbenchModes/modeState';
import styles from './PluginsSettings.module.css';

const PresetContent: React.FC = () => {
  const { t } = useTranslation();
  const [defaultPreset, setDefaultPreset] = useState(() => {
    try {
      return parseMode(localStorage.getItem(modeKey('new'))).preset;
    } catch {
      return 'standard';
    }
  });
  const [presets, setPresets] = useState(readCustomPresets);
  const [editing, setEditing] = useState<CustomPreset | null>(null);
  const save = (next: CustomPreset[]) => {
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
      setPresets(next);
      window.dispatchEvent(new Event('personal-workbench-presets'));
      return true;
    } catch {
      Message.error(t('guid.modes.saveError'));
      return false;
    }
  };
  return (
    <div>
      <div className={styles.sectionBar}>
        <h2>{t('guid.modes.builtinPresets')}</h2>
        <Button
          type='text'
          icon={<Info />}
          onClick={() => Modal.info({ title: t('guid.modes.modeHelp'), content: t('guid.modes.presetCapabilityHint') })}
        >
          {t('guid.modes.modeHelp')}
        </Button>
      </div>
      <div className={styles.presetGrid}>
        {(['standard', 'ptc', 'minimal', 'creative'] as const).map((preset) => {
          const Icon = { standard: AllApplication, ptc: Code, minimal: Terminal, creative: MagicHat }[preset];
          const selected = defaultPreset === preset;
          return (
            <article className={`${styles.presetCard} ${selected ? styles.selectedPreset : ''}`} key={preset}>
              <div className={styles.presetHeading}>
                <span className={styles.presetIcon}>
                  <Icon size={21} />
                </span>
                <div className={styles.presetTitle}>
                  <h3>{t(`guid.modes.${preset}`)}</h3>
                  <span className={styles.presetCode}>{preset}</span>
                </div>
                <Tag size='small'>{t(selected ? 'guid.modes.newChatDefault' : 'guid.modes.builtin')}</Tag>
              </div>
              <p>{t(`guid.modes.${preset}Description`)}</p>
              <div className={styles.presetFooter}>
                <Button
                  type='text'
                  onClick={() =>
                    Modal.info({
                      title: t(`guid.modes.${preset}`),
                      content: (
                        <>
                          <p>{t(`guid.modes.${preset}Description`)}</p>
                          <p>{t('guid.modes.presetCapabilityHint')}</p>
                        </>
                      ),
                    })
                  }
                >
                  {t('guid.modes.modeHelp')}
                </Button>
                <Button
                  size='small'
                  type={selected ? 'secondary' : 'outline'}
                  disabled={selected}
                  onClick={() => {
                    try {
                      const key = modeKey('new');
                      localStorage.setItem(
                        key,
                        JSON.stringify({ ...parseMode(localStorage.getItem(key)), preset, configured: true })
                      );
                      setDefaultPreset(preset);
                    } catch {
                      Message.error(t('guid.modes.saveError'));
                    }
                  }}
                >
                  {t(selected ? 'guid.modes.currentDefault' : 'guid.modes.setDefault')}
                </Button>
              </div>
            </article>
          );
        })}
        {presets.map((preset) => (
          <article className={styles.presetCard} key={preset.id}>
            <h3>{preset.name}</h3>
            <p>{preset.rules}</p>
            <div className='flex gap-8px'>
              <Button type='text' icon={<SettingConfig />} onClick={() => setEditing(preset)}>
                {t('common.edit')}
              </Button>
              <Button
                type='text'
                status='danger'
                onClick={() =>
                  Modal.confirm({
                    title: t('guid.modes.deletePreset'),
                    onOk: () => {
                      save(presets.filter((entry) => entry.id !== preset.id));
                    },
                  })
                }
              >
                {t('common.delete')}
              </Button>
            </div>
          </article>
        ))}
      </div>
      <Button
        icon={<Plus />}
        className='mt-20px'
        disabled={presets.length >= 50}
        onClick={() => setEditing({ id: crypto.randomUUID(), name: '', rules: '' })}
      >
        {t('guid.modes.addPreset')}
      </Button>
      <Modal
        visible={Boolean(editing)}
        title={t('guid.modes.addPreset')}
        onCancel={() => setEditing(null)}
        okButtonProps={{ disabled: !editing?.name.trim() || !editing?.rules.trim() }}
        onOk={() => {
          if (
            editing &&
            save([
              ...presets.filter((entry) => entry.id !== editing.id),
              { ...editing, name: editing.name.trim(), rules: editing.rules.trim() },
            ])
          )
            setEditing(null);
        }}
      >
        <Input
          value={editing?.name ?? ''}
          onChange={(name) => setEditing((value) => (value ? { ...value, name } : value))}
          maxLength={80}
          placeholder={t('guid.modes.presetName')}
          aria-label={t('guid.modes.presetName')}
        />
        <Input.TextArea
          className='mt-16px'
          value={editing?.rules ?? ''}
          onChange={(rules) => setEditing((value) => (value ? { ...value, rules } : value))}
          maxLength={8000}
          autoSize={{ minRows: 7, maxRows: 16 }}
          placeholder={t('guid.modes.presetRules')}
          aria-label={t('guid.modes.presetRules')}
        />
      </Modal>
    </div>
  );
};

const PluginContent: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const {
    data: loaded = [],
    error: loadedError,
    isLoading,
    mutate: reloadLoaded,
  } = useSWR('workbench.enabled-extensions', () => ipcBridge.extensions.getLoadedExtensions.invoke());
  const {
    data: catalog = [],
    error: catalogError,
    mutate: reloadCatalog,
  } = useSWR('workbench.plugin-catalog', () => ipcBridge.hub.getExtensionList.invoke());
  const refresh = () => {
    void reloadLoaded();
    void reloadCatalog();
  };
  useEffect(() => ipcBridge.hub.onStateChanged.on(() => refresh()), []);
  const run = async (name: string, action: () => Promise<unknown>) => {
    setBusy(name);
    try {
      await action();
      refresh();
      void mutate('extension.settings.tabs');
    } catch {
      Message.error(t('guid.modes.pluginActionError'));
    } finally {
      setBusy('');
    }
  };
  const visible = (name: string, description?: string) =>
    `${name} ${description ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase());
  const market = catalog.filter(
    (item) =>
      Object.keys(item.contributes ?? {}).some((key) => key !== 'acpAdapters') &&
      visible(item.display_name, item.description)
  );
  return (
    <div>
      <div className={styles.pluginToolbar}>
        <Input value={query} onChange={setQuery} allowClear placeholder={t('guid.modes.searchPlugins')} />
        <Button icon={<Refresh />} onClick={refresh}>
          {t('guid.modes.refresh')}
        </Button>
        <Button onClick={() => void navigate('/settings/tools')}>{t('guid.modes.connections')}</Button>
      </div>
      {(loadedError || catalogError) && (
        <Alert type='error' content={t('guid.modes.pluginLoadError')} className='mb-16px' />
      )}
      <Tabs defaultActiveTab='installed'>
        <Tabs.TabPane key='installed' title={t('guid.modes.installed')}>
          {isLoading ? (
            <Spin />
          ) : !loaded.length ? (
            <Empty description={t('guid.modes.noPlugins')} />
          ) : (
            <div className={styles.pluginList}>
              {loaded
                .filter((item) => visible(item.display_name, item.description))
                .map((plugin) => (
                  <article className={styles.pluginCard} key={plugin.name}>
                    <span className={styles.pluginIcon}>
                      <Puzzle size={22} />
                    </span>
                    <div className='flex-1 min-w-0'>
                      <h3>
                        {plugin.display_name || plugin.name}
                        <small>{plugin.version}</small>
                      </h3>
                      <p>{plugin.description}</p>
                    </div>
                    <Switch
                      checked={plugin.enabled}
                      loading={busy === plugin.name}
                      aria-label={plugin.display_name || plugin.name}
                      onChange={(enabled) =>
                        void run(plugin.name, () =>
                          enabled
                            ? ipcBridge.extensions.enableExtension.invoke({ name: plugin.name })
                            : ipcBridge.extensions.disableExtension.invoke({ name: plugin.name })
                        )
                      }
                    />
                  </article>
                ))}
            </div>
          )}
        </Tabs.TabPane>
        <Tabs.TabPane key='catalog' title={t('guid.modes.catalog')}>
          {!market.length ? (
            <Empty description={t('guid.modes.noCatalog')} />
          ) : (
            <div className={styles.pluginList}>
              {market.map((plugin) => (
                <article className={styles.pluginCard} key={plugin.name}>
                  <span className={styles.pluginIcon}>
                    <Puzzle size={22} />
                  </span>
                  <div className='flex-1 min-w-0'>
                    <h3>{plugin.display_name}</h3>
                    <p>{plugin.description}</p>
                  </div>
                  <Button
                    disabled={['installed', 'installing', 'uninstalling'].includes(plugin.status)}
                    loading={busy === plugin.name || plugin.status === 'installing'}
                    onClick={() =>
                      void run(plugin.name, () =>
                        plugin.status === 'update_available'
                          ? ipcBridge.hub.update.invoke({ name: plugin.name })
                          : plugin.status === 'install_failed'
                            ? ipcBridge.hub.retryInstall.invoke({ name: plugin.name })
                            : ipcBridge.hub.install.invoke({ name: plugin.name })
                      )
                    }
                  >
                    {t(
                      plugin.status === 'installed'
                        ? 'guid.modes.installed'
                        : plugin.status === 'update_available'
                          ? 'guid.modes.updatePlugin'
                          : 'guid.modes.install'
                    )}
                  </Button>
                </article>
              ))}
            </div>
          )}
        </Tabs.TabPane>
      </Tabs>
    </div>
  );
};
const PluginsSettings: React.FC = () => {
  const { t } = useTranslation();
  return (
    <SettingsPageWrapper contentClassName='max-w-1000px'>
      <SettingsPageHeader title={t('guid.modes.plugins')} description={t('guid.modes.pluginShortDescription')} />
      <div className={styles.pageContent}>
        <PluginContent />
      </div>
    </SettingsPageWrapper>
  );
};
export const AgentPresetsSettings: React.FC = () => {
  const { t } = useTranslation();
  return (
    <SettingsPageWrapper contentClassName='max-w-1000px'>
      <SettingsPageHeader title={t('guid.modes.presets')} description={t('guid.modes.presetsDescription')} />
      <div className={styles.pageContent}>
        <PresetContent />
      </div>
    </SettingsPageWrapper>
  );
};
export default PluginsSettings;
