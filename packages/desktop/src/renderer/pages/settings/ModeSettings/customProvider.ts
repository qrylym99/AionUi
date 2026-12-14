// Custom API form adapter by qrylym99, 2026-12-14. Apache-2.0.
import type { IProvider } from '@/common/config/storage';
import { updateModelSettings } from '@/common/utils/modelCapabilities';
export type ApiProtocol = 'openai' | 'responses' | 'anthropic' | 'gemini';
export type CustomProviderInput = {
  id: string;
  name: string;
  url: string;
  key: string;
  protocol: ApiProtocol;
  models: string;
};
export function providerPlatform(protocol: ApiProtocol): string {
  return protocol === 'anthropic' || protocol === 'gemini' ? protocol : 'custom';
}
export function validateEndpoint(url: string): string {
  const value = new URL(url.trim());
  if (!['http:', 'https:'].includes(value.protocol) || value.username || value.password || value.hash || value.search)
    throw new Error('url');
  return value.toString().replace(/\/$/, '');
}
export function buildCustomProvider(input: CustomProviderInput): IProvider {
  if (!/^[a-z][a-z0-9_-]{0,63}$/.test(input.id.trim())) throw new Error('id');
  if (!input.name.trim() || !input.key.trim()) throw new Error('required');
  const models = [
    ...new Set(
      input.models
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean)
    ),
  ];
  if (!models.length) throw new Error('models');
  return {
    id: input.id.trim(),
    name: input.name.trim(),
    platform: providerPlatform(input.protocol),
    base_url: validateEndpoint(input.url),
    api_key: input.key.trim(),
    models,
    enabled: true,
    model_settings: updateModelSettings(
      undefined,
      models,
      'auto',
      input.protocol === 'responses' ? 'responses' : input.protocol === 'openai' ? 'chat_completions' : 'auto'
    ),
  };
}
