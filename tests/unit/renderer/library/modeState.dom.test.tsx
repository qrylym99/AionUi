// Workbench mode tests by qrylym99, 2026-12-14. Apache-2.0.
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildModeInput,
  defaultMode,
  modeKey,
  parseMode,
  stripModeContext,
} from '@/renderer/components/chat/SendBox/WorkbenchModes/modeState';
import { useWorkbenchMode } from '@/renderer/components/chat/SendBox/WorkbenchModes/useWorkbenchMode';

describe('workbench modes', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });
  it('leaves ordinary chat unchanged until a preference is explicitly selected', () => {
    expect(buildModeInput('Hello', defaultMode())).toBe('Hello');
  });
  it('sends planning instructions to the model and keeps the visible user message clean', () => {
    const input = buildModeInput('Review this project', { ...defaultMode(), mode: 'plan', configured: true });
    expect(input).toContain('Do not edit files');
    expect(stripModeContext(input)).toBe('Review this project');
  });
  it('carries the active goal and its verification criteria until paused', () => {
    const goal = { ...defaultMode(), mode: 'goal' as const, configured: true, goal: 'Fix every failing test' };
    expect(JSON.parse(buildModeInput('Continue', goal).split('\n')[1]).rules).toContain(
      'ACTIVE GOAL: "Fix every failing test"'
    );
    expect(buildModeInput('Stop for now', { ...goal, paused: true })).toContain('Any earlier workbench goal is paused');
  });
  it('adds actual selected plugin names without claiming authorization', () => {
    const input = buildModeInput('Read notes', { ...defaultMode(), configured: true, plugins: ['notes-plugin'] });
    expect(input).toContain('notes-plugin');
    expect(input).toContain('Do not claim a connection or authorization');
  });
  it('preserves arbitrary user text that resembles an invalid mode marker', () => {
    const input = '[[WORKBENCH_CONTEXT_V1]]\ninvalid\n[[/WORKBENCH_CONTEXT_V1]]\n\nhello';
    expect(stripModeContext(input)).toBe(input);
    expect(parseMode('invalid')).toEqual(defaultMode());
  });
  it('persists goal state and isolates different conversations', () => {
    const { result } = renderHook(() => useWorkbenchMode('conversation-a'));
    act(() => {
      result.current.update({ mode: 'goal', goal: 'Finish the report' });
    });
    expect(parseMode(localStorage.getItem(modeKey('conversation-a'))).goal).toBe('Finish the report');
    expect(localStorage.getItem(modeKey('conversation-b'))).toBeNull();
  });
  it('retains previous settings when storage rejects a change', () => {
    const { result } = renderHook(() => useWorkbenchMode('conversation-a'));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    act(() => {
      result.current.update({ mode: 'plan' });
    });
    expect(result.current.state.mode).toBe('chat');
    expect(result.current.error).toBe(true);
  });
});
