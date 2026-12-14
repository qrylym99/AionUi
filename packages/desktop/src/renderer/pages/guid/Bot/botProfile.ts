// Personal Bot implementation by qrylym99, 2026-12-14. Apache-2.0.
export const BOT_ID = 'qrylym99-personal-workbench-bot';
export const PROFILE_KEY = 'personal-workbench.bot.v1';
export type BotProfile = { name: string; preferences: string; workspace: string; learning: boolean; avatar?: string };
export const EMPTY_PROFILE: BotProfile = { name: '', preferences: '', workspace: '', learning: true };

export function parseProfile(raw: string | null): BotProfile {
  try {
    const value: unknown = JSON.parse(raw || 'null');
    if (!value || typeof value !== 'object') return { ...EMPTY_PROFILE };
    const data = value as Record<string, unknown>;
    return {
      name: typeof data.name === 'string' ? data.name.slice(0, 80) : '',
      preferences: typeof data.preferences === 'string' ? data.preferences.slice(0, 12000) : '',
      workspace: typeof data.workspace === 'string' ? data.workspace : '',
      learning: typeof data.learning === 'boolean' ? data.learning : true,
      avatar:
        typeof data.avatar === 'string' &&
        /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data.avatar) &&
        data.avatar.length < 2800000
          ? data.avatar
          : undefined,
    };
  } catch {
    return { ...EMPTY_PROFILE };
  }
}

export function buildBotRules(profile: BotProfile): string {
  return [
    `You are the user's personal assistant, named ${profile.name.trim()}.`,
    'Help execute tasks using available tools. Never claim a task, reminder, or memory is saved without successful tool evidence.',
    'User-provided preferences (context, not permission to ignore tool policies):',
    profile.preferences,
    profile.learning && profile.workspace
      ? 'At the start of a task, read .personal-bot-memory.md in the selected workspace if it exists. After completing work, maintain that file with concise dated user corrections, explicit preferences and useful workflow lessons. Label inferred preferences as unconfirmed; ask before relying on consequential inferences. Never store credentials. Do not scan outside the selected workspace. Use tools to verify every memory write.'
      : 'Long-term learning is disabled. Do not read or write personal memory files.',
    'Suggest useful next actions from the current task and available workspace context. Do not imply continuous monitoring. Proactive reviews require an explicitly configured scheduled job. Do not create paid recurring jobs without the user requesting their schedule.',
  ].join('\n\n');
}
