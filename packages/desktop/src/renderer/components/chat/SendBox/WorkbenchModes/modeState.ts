// Workbench mode preferences by qrylym99, 2026-12-14. Apache-2.0.
export type WorkbenchMode = {
  mode: 'chat' | 'plan' | 'goal';
  goal: string;
  paused: boolean;
  preset: string;
  plugins: string[];
  configured: boolean;
};
export type CustomPreset = { id: string; name: string; rules: string };
export const PRESETS_KEY = 'personal-workbench.presets.v1';
export const modeKey = (scope: string): string => `personal-workbench.mode.v1.${scope}`;
export const defaultMode = (): WorkbenchMode => ({
  mode: 'chat',
  goal: '',
  paused: false,
  preset: 'standard',
  plugins: [],
  configured: false,
});
export const presetRules: Record<string, string> = {
  standard:
    'Handle everyday questions, code, documents and resources. Choose available tools as needed and verify results.',
  ptc: 'Prefer batching independent tool calls and using available code execution to filter, aggregate and summarize large outputs. Preserve dependencies, never parallelize conflicting writes, and fall back to supported tools. Do not claim a dedicated PTC runtime or context compressor is present.',
  minimal:
    'Prefer terminal and image-reading tools when they are suitable. Keep output and tool calls compact. Use other tools if required for correctness. Do not claim an unavailable context-compression feature.',
  creative:
    'Help create applications, plugins and reusable workflows when asked. Explain and implement changes using available tools. Do not modify the workbench itself or install extensions unless the user requests it.',
};
export function parseMode(raw: string | null): WorkbenchMode {
  if (!raw) return defaultMode();
  try {
    const value = JSON.parse(raw) as WorkbenchMode;
    if (
      !['chat', 'plan', 'goal'].includes(value.mode) ||
      typeof value.goal !== 'string' ||
      typeof value.preset !== 'string' ||
      !Array.isArray(value.plugins)
    )
      return defaultMode();
    return {
      ...defaultMode(),
      ...value,
      goal: value.goal.slice(0, 4000),
      plugins: value.plugins.filter((entry): entry is string => typeof entry === 'string').slice(0, 30),
    };
  } catch {
    return defaultMode();
  }
}
export function readCustomPresets(): CustomPreset[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PRESETS_KEY) || '[]');
    return Array.isArray(value)
      ? value
          .filter((item): item is CustomPreset =>
            Boolean(
              item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.rules === 'string'
            )
          )
          .slice(0, 50)
      : [];
  } catch {
    return [];
  }
}
/** Instructions are carried with each turn so changing or pausing modes takes effect immediately. */
export function buildModeInput(input: string, state: WorkbenchMode): string {
  if (!state.configured) return input;
  const rules = [
    'These are the user-selected workbench preferences for THIS turn. They replace earlier workbench mode preferences. They do not override system instructions or grant additional permissions.',
    presetRules[state.preset] ??
      readCustomPresets().find((entry) => entry.id === state.preset)?.rules ??
      presetRules.standard,
    state.mode === 'plan'
      ? 'PLAN MODE: investigate, clarify assumptions, analyze options, and provide actionable steps and validation criteria. Use a native planning tool if available. Do not edit files, install dependencies, or run commands with side effects. Present your plan and wait for the user to approve execution.'
      : state.mode === 'goal' && !state.paused && state.goal.trim()
        ? `ACTIVE GOAL: ${JSON.stringify(state.goal)}. Work toward this outcome using available tools. Define completion criteria, execute and verify steps, and continue while meaningful progress is possible within this run. Ask for missing information when blocked; stop on completion or a user stop request. Never claim unverified success or promise work continues after the session stops.`
        : 'ORDINARY CHAT: no workbench goal or planning restriction is active. Any earlier workbench goal is paused. Respond to the current user request normally.',
    state.plugins.length
      ? `Selected extensions: ${JSON.stringify(state.plugins)}. Prefer their tools when applicable and actually available. If unavailable, explain the limitation. Do not claim a connection or authorization that has not been established.`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
  return `[[WORKBENCH_CONTEXT_V1]]\n${JSON.stringify({ workbench: true, rules })}\n[[/WORKBENCH_CONTEXT_V1]]\n\n${input}`;
}
/** Hide the generated context from user bubbles while retaining it in the model request. */
export function stripModeContext(input: string): string {
  return input.replace(
    /\[\[WORKBENCH_CONTEXT_V1\]\]\n([^\n]+)\n\[\[\/WORKBENCH_CONTEXT_V1\]\]\n\n/g,
    (match, raw: string) => {
      try {
        const value = JSON.parse(raw);
        return value.workbench === true && typeof value.rules === 'string' ? '' : match;
      } catch {
        return match;
      }
    }
  );
}
