// Compact provider management by qrylym99, 2026-12-14. Apache-2.0.
import React, { Suspense, useState } from 'react';
import {
  Alert,
  Button,
  Drawer,
  Empty,
  Input,
  Message,
  Modal,
  Spin,
  Switch,
  Tag,
  Tooltip,
} from '@arco-design/web-react';
import { Plus, Search } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import type { IProvider } from '@/common/config/storage';
import { useProvidersQuery } from '@/renderer/hooks/agent/useModelProviderList';
import EditModeModal from '../components/EditModeModal';
import SettingsPageHeader from '../components/SettingsPageHeader';
import CustomProviderForm from './CustomProviderForm';
import styles from './ProviderList.module.css';
const AdvancedModels = React.lazy(
  () => import('@/renderer/components/settings/SettingsModal/contents/ModelModalContent')
);

const ProviderList: React.FC = () => {
  const { t } = useTranslation();
  const { data: providers = [], error, isLoading, mutate } = useProvidersQuery();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [busy, setBusy] = useState('');
  const save = async (provider: IProvider, onSaved?: () => void) => {
    setBusy(provider.id);
    try {
      const { id, ...body } = provider;
      await ipcBridge.mode.updateProvider.invoke({ id, ...body });
      await mutate();
      onSaved?.();
    } catch {
      Message.error(t('guid.customApi.saveFailed'));
    } finally {
      setBusy('');
    }
  };
  const [edit, editContext] = EditModeModal.useModal({
    onChange: (provider) => {
      void save(provider, () => edit.close());
    },
  });
  const remove = (provider: IProvider) =>
    Modal.confirm({
      title: t('guid.models.removeTitle', { name: provider.name }),
      content: t('guid.models.removeHint'),
      onOk: async () => {
        setBusy(provider.id);
        try {
          await ipcBridge.mode.deleteProvider.invoke({ id: provider.id });
          await mutate();
        } catch {
          Message.error(t('guid.customApi.saveFailed'));
        } finally {
          setBusy('');
        }
      },
    });
  const shown = providers.filter((provider) =>
    `${provider.name} ${provider.platform}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())
  );
  return (
    <div className={styles.page}>
      <SettingsPageHeader
        title={t('settings.model')}
        description={t('guid.models.description')}
        actions={
          <Button type='text' onClick={() => setAdvanced(true)}>
            {t('guid.models.advanced')}
          </Button>
        }
      />
      <Input
        className={styles.search}
        prefix={<Search />}
        value={query}
        onChange={setQuery}
        allowClear
        placeholder={t('guid.models.search')}
        aria-label={t('guid.models.search')}
      />
      {error && <Alert type='error' content={t('guid.models.loadError')} />}
      {isLoading ? (
        <Spin />
      ) : !shown.length ? (
        <Empty description={t(query ? 'guid.library.noResults' : 'guid.models.empty')} />
      ) : (
        <div className={styles.providerList}>
          {shown.map((provider) => {
            const enabled = (provider.models ?? []).filter((model) => provider.model_enabled?.[model] !== false).length;
            return (
              <article className={styles.providerRow} key={provider.id}>
                <div className={styles.providerIdentity}>
                  <h3>{provider.name}</h3>
                  <Tag size='small'>{provider.platform}</Tag>
                  <Tooltip content={t('guid.models.enabledModels', { count: enabled })}>
                    <span className={`${styles.statusDot} ${enabled ? styles.enabled : ''}`} />
                  </Tooltip>
                  <span className={styles.modelCount}>
                    {t('guid.models.modelCount', { count: provider.models?.length ?? 0 })}
                  </span>
                </div>
                <div className={styles.providerActions}>
                  <Tooltip content={t('guid.models.enableProvider')}>
                    <Switch
                      size='small'
                      checked={enabled > 0}
                      disabled={!provider.models?.length}
                      loading={busy === provider.id}
                      aria-label={t('guid.models.enableProvider')}
                      onChange={(checked) =>
                        void save({
                          ...provider,
                          model_enabled: Object.fromEntries((provider.models ?? []).map((model) => [model, checked])),
                        })
                      }
                    />
                  </Tooltip>
                  <Button size='small' type='outline' onClick={() => edit.open({ data: provider })}>
                    {t('common.edit')}
                  </Button>
                  <Button
                    type='text'
                    size='small'
                    status='danger'
                    disabled={busy === provider.id}
                    onClick={() => remove(provider)}
                  >
                    {t('common.delete')}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <Button type='dashed' className={styles.addProvider} icon={<Plus />} onClick={() => setAdding(true)}>
        {t('guid.models.addProvider')}
      </Button>
      <p className={styles.listHint}>{t('guid.models.statusHint')}</p>
      {editContext}
      <Modal
        visible={adding}
        title={t('guid.models.addProvider')}
        footer={null}
        style={{ width: 660 }}
        onCancel={() => setAdding(false)}
        unmountOnExit
      >
        <div className={styles.modalForm}>
          <CustomProviderForm onSaved={() => setAdding(false)} />
        </div>
      </Modal>
      <Drawer
        visible={advanced}
        title={t('guid.models.advanced')}
        width='85%'
        onCancel={() => setAdvanced(false)}
        footer={null}
        unmountOnExit
      >
        <Suspense fallback={<Spin />}>
          <AdvancedModels />
        </Suspense>
      </Drawer>
    </div>
  );
};
export default ProviderList;
