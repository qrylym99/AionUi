import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import BotLists from '@/renderer/pages/guid/Bot/BotLists';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
describe('Bot task lists', () => {
  beforeEach(() => localStorage.clear());
  it('persists a to-do item and restores it after remounting', () => {
    const { unmount } = render(<BotLists kind='todo' onRun={vi.fn()} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Read my notes' } });
    fireEvent.click(screen.getByRole('button', { name: 'guid.bot.addTask' }));
    unmount();
    render(<BotLists kind='todo' onRun={vi.fn()} />);
    expect(screen.getByText('Read my notes')).toBeInTheDocument();
  });
  it('keeps automation instructions separate and only runs after an explicit click', () => {
    localStorage.setItem(
      'personal-workbench.bot.todo',
      JSON.stringify([{ id: 'a', text: 'Private todo', done: false }])
    );
    localStorage.setItem(
      'personal-workbench.bot.automation',
      JSON.stringify([{ id: 'b', text: 'Summarize my notes', done: false }])
    );
    const run = vi.fn();
    render(<BotLists kind='automation' onRun={run} />);
    expect(screen.queryByText('Private todo')).not.toBeInTheDocument();
    expect(run).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'guid.bot.runTask' }));
    expect(run).toHaveBeenCalledWith('Summarize my notes');
  });
  it('recovers from invalid saved list data', () => {
    localStorage.setItem('personal-workbench.bot.todo', '{broken');
    render(<BotLists kind='todo' onRun={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'guid.bot.addTask' })).toBeDisabled();
  });
});
