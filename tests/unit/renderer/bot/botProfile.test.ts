import { describe, expect, it } from 'vitest';
import { parseProfile, buildBotRules } from '@/renderer/pages/guid/Bot/botProfile';
describe('Bot profile', () => {
  it('rejects external or executable avatar sources', () => {
    expect(parseProfile(JSON.stringify({ avatar: 'https://example.com/avatar.png' })).avatar).toBeUndefined();
    expect(parseProfile(JSON.stringify({ avatar: 'data:image/svg+xml;base64,AAAA' })).avatar).toBeUndefined();
    expect(parseProfile(JSON.stringify({ avatar: 'data:image/png;base64,AAAA' })).avatar).toBe(
      'data:image/png;base64,AAAA'
    );
  });
  it('recovers from corrupt data and rejects malformed fields', () => {
    expect(parseProfile('{broken').name).toBe('');
    expect(parseProfile('{"name":42}').name).toBe('');
  });
  it('carries preferences into verifiable workspace learning instructions', () => {
    const rules = buildBotRules({ name: 'Nova', preferences: 'Use Markdown', workspace: 'D:/Notes', learning: true });
    expect(rules).toContain('Nova');
    expect(rules).toContain('Use Markdown');
    expect(rules).toContain('.personal-bot-memory.md');
  });
  it('disables file learning without a workspace or when switched off', () => {
    expect(buildBotRules({ name: 'Nova', preferences: '', workspace: '', learning: true })).not.toContain(
      '.personal-bot-memory.md'
    );
    expect(buildBotRules({ name: 'Nova', preferences: '', workspace: 'D:/Notes', learning: false })).toContain(
      'Do not read or write personal memory files'
    );
  });
});
