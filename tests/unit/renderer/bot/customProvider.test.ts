import { describe, expect, it } from 'vitest';
import {
  buildCustomProvider,
  validateEndpoint,
  type CustomProviderInput,
} from '@/renderer/pages/settings/ModeSettings/customProvider';
const input: CustomProviderInput = {
  id: 'my-gateway',
  name: 'My gateway',
  url: 'https://example.invalid/v1/',
  key: 'test-key',
  protocol: 'openai',
  models: 'model-a\nmodel-b,model-a',
};
describe('Custom model API adapter', () => {
  it('keeps the gateway address and de-duplicates exact model IDs', () => {
    const provider = buildCustomProvider(input);
    expect(provider.base_url).toBe('https://example.invalid/v1');
    expect(provider.models).toEqual(['model-a', 'model-b']);
    expect(provider.model_settings?.['model-a'].openai_api_mode).toBe('chat_completions');
  });
  it('persists Responses mode separately from Chat Completions', () => {
    const provider = buildCustomProvider({ ...input, protocol: 'responses' });
    expect(provider.platform).toBe('custom');
    expect(provider.model_settings?.['model-a'].openai_api_mode).toBe('responses');
  });
  it.each(['anthropic', 'gemini'] as const)('routes %s to its native protocol adapter', (protocol) => {
    expect(buildCustomProvider({ ...input, protocol }).platform).toBe(protocol);
  });
  it.each(['https://user:password@example.com', 'file:///tmp', 'https://example.com?key=secret', 'not a url'])(
    'rejects unsuitable endpoint %s',
    (url) => {
      expect(() => validateEndpoint(url)).toThrow();
    }
  );
  it('requires valid identity, a key and at least one model', () => {
    expect(() => buildCustomProvider({ ...input, id: 'Bad ID' })).toThrow('id');
    expect(() => buildCustomProvider({ ...input, key: '' })).toThrow('required');
    expect(() => buildCustomProvider({ ...input, models: '\n , ' })).toThrow('models');
  });
});
