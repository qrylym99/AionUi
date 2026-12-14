// Custom API settings by qrylym99, 2026-12-14. Apache-2.0.
import React, { useState } from 'react';
import { Alert, Button, Card, Form, Input, Select } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import { mutate } from 'swr';
import {
  buildCustomProvider,
  validateEndpoint,
  providerPlatform,
  type ApiProtocol,
  type CustomProviderInput,
} from './customProvider';
const EMPTY: CustomProviderInput = { id: '', name: '', url: '', key: '', protocol: 'openai', models: '' };
const CustomProviderForm: React.FC<{ onSaved?: () => void }> = ({ onSaved }) => {
  const { t } = useTranslation();
  const [input, setInput] = useState({ ...EMPTY });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const change = <K extends keyof CustomProviderInput>(key: K, value: CustomProviderInput[K]): void => {
    setInput((previous) => ({ ...previous, [key]: value }));
    setNotice(null);
  };
  const save = async (): Promise<void> => {
    let provider;
    try {
      provider = buildCustomProvider(input);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      setNotice({
        error: true,
        text: t(
          code === 'id'
            ? 'guid.customApi.invalidId'
            : code === 'models'
              ? 'guid.customApi.modelsRequired'
              : code === 'required'
                ? 'guid.customApi.required'
                : 'guid.customApi.invalidUrl'
        ),
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const existing = await ipcBridge.mode.listProviders.invoke();
      if (existing.some((item) => item.id === provider.id)) {
        setNotice({ error: true, text: t('guid.customApi.duplicate') });
        return;
      }
      await ipcBridge.mode.createProvider.invoke(provider);
      await mutate('providers');
      setInput((previous) => ({ ...previous, key: '' }));
      setNotice({ error: false, text: t('guid.customApi.saved') });
      onSaved?.();
    } catch {
      setNotice({ error: true, text: t('guid.customApi.saveFailed') });
    } finally {
      setBusy(false);
    }
  };
  const fetchModels = async (): Promise<void> => {
    let url: string;
    try {
      url = validateEndpoint(input.url);
      if (!input.key.trim()) throw new Error();
    } catch {
      setNotice({ error: true, text: t('guid.customApi.fetchRequired') });
      return;
    }
    const snapshot = { ...input };
    setLoading(true);
    setNotice(null);
    try {
      const result = await ipcBridge.mode.fetchModelList.invoke({
        base_url: url,
        api_key: input.key.trim(),
        platform: providerPlatform(input.protocol),
        try_fix: false,
      });
      const models = result.models.map((model) => (typeof model === 'string' ? model : model.id));
      if (!models.length) {
        setNotice({ error: true, text: t('guid.customApi.fetchFailed') });
        return;
      }
      setInput((previous) =>
        previous.url === snapshot.url && previous.key === snapshot.key && previous.protocol === snapshot.protocol
          ? {
              ...previous,
              models: [
                ...new Set([
                  ...previous.models
                    .split(/[,\n]/)
                    .map((item) => item.trim())
                    .filter(Boolean),
                  ...models,
                ]),
              ].join('\n'),
            }
          : previous
      );
    } catch {
      setNotice({ error: true, text: t('guid.customApi.fetchFailed') });
    } finally {
      setLoading(false);
    }
  };
  return (
    <Card className='mb-24px' title={t('guid.customApi.title')}>
      <p className='text-t-secondary mt-0'>{t('guid.customApi.description')}</p>
      {notice && <Alert className='mb-16px' type={notice.error ? 'error' : 'success'} content={notice.text} />}
      <Form layout='vertical'>
        <div className='grid grid-cols-1 md:grid-cols-2 gap-x-20px'>
          <Form.Item label='Provider ID' required>
            <Input
              aria-label='Provider ID'
              value={input.id}
              onChange={(value) => change('id', value)}
              placeholder='my-gateway'
              maxLength={64}
              disabled={busy || loading}
            />
          </Form.Item>
          <Form.Item label={t('guid.customApi.name')} required>
            <Input
              aria-label={t('guid.customApi.name')}
              value={input.name}
              onChange={(value) => change('name', value)}
              disabled={busy || loading}
            />
          </Form.Item>
        </div>
        <Form.Item label={t('guid.customApi.url')} required>
          <Input
            aria-label={t('guid.customApi.url')}
            value={input.url}
            onChange={(value) => change('url', value)}
            placeholder='https://gateway.example/v1'
            disabled={busy || loading}
          />
        </Form.Item>
        <Form.Item label={t('guid.customApi.protocol')} required>
          <Select
            value={input.protocol}
            onChange={(value: ApiProtocol) => change('protocol', value)}
            disabled={busy || loading}
            options={[
              { value: 'openai', label: 'OpenAI Chat Completions' },
              { value: 'responses', label: 'OpenAI Responses' },
              { value: 'anthropic', label: 'Anthropic Messages' },
              { value: 'gemini', label: 'Gemini API' },
            ]}
          />
        </Form.Item>
        <Form.Item label={t('guid.customApi.key')} required>
          <Input.Password
            aria-label={t('guid.customApi.key')}
            autoComplete='new-password'
            value={input.key}
            onChange={(value) => change('key', value)}
            disabled={busy || loading}
          />
        </Form.Item>
        <Form.Item label={t('guid.customApi.models')} required>
          <Input.TextArea
            aria-label={t('guid.customApi.models')}
            value={input.models}
            onChange={(value) => change('models', value)}
            placeholder={t('guid.customApi.modelsHint')}
            autoSize={{ minRows: 3, maxRows: 8 }}
            disabled={busy || loading}
          />
        </Form.Item>
        <div className='flex flex-wrap gap-12px'>
          <Button onClick={() => void fetchModels()} loading={loading} disabled={busy}>
            {t('guid.customApi.fetch')}
          </Button>
          <Button type='primary' loading={busy} disabled={loading} onClick={() => void save()}>
            {t('common.save')}
          </Button>
        </div>
      </Form>
    </Card>
  );
};
export default CustomProviderForm;
