import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import BotPage from '@/renderer/pages/guid/Bot';
import { BOT_ID, PROFILE_KEY } from '@/renderer/pages/guid/Bot/botProfile';
const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  hasModel: false,
  conversationCreate: vi.fn(),
  query: 'panel=settings',
  setParams: vi.fn(),
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  write: vi.fn(),
}));
vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return { ...actual, Message: { ...actual.Message, success: vi.fn() } };
});
vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [new URLSearchParams(mocks.query), mocks.setParams],
  useParams: () => ({}),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'zh-CN' } }) }));
vi.mock('swr', () => ({ mutate: vi.fn() }));
vi.mock('@/renderer/pages/guid/Bot/ReasoningEffortSelect', () => ({
  default: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <select aria-label='test-effort' value={value} onChange={(event) => onChange(event.target.value)}>
      <option value=''>Auto</option>
      <option value='high'>High</option>
    </select>
  ),
}));
vi.mock('@/renderer/hooks/agent/useModelProviderList', () => ({
  useModelProviderList: () => ({
    providers: mocks.hasModel
      ? [
          {
            id: 'test-provider',
            name: 'Test',
            platform: 'openai',
            base_url: 'https://example.invalid',
            api_key: 'test',
            models: ['test-model'],
          },
        ]
      : [],
    getAvailableModels: () => ['test-model'],
  }),
}));
vi.mock('@/common', () => ({
  ipcBridge: {
    conversation: { create: { invoke: mocks.conversationCreate } },
    assistants: { list: { invoke: mocks.list }, create: { invoke: mocks.create }, update: { invoke: mocks.update } },
    fs: { writeAssistantRule: { invoke: mocks.write } },
  },
}));
vi.mock('@/renderer/components/workspace', () => ({
  WorkspaceFolderSelect: ({ value, onChange }: { value?: string; onChange: (value: string) => void }) => (
    <input aria-label='workspace' value={value || ''} onChange={(event) => onChange(event.target.value)} />
  ),
}));
describe('Personal Bot setup', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    mocks.hasModel = false;
    mocks.conversationCreate.mockResolvedValue({ id: 'bot-chat-1' });
    mocks.query = 'panel=settings';
    mocks.list.mockResolvedValue([{ id: 'builtin', agent: { type: 'aionrs' }, agent_id: 'internal-engine' }]);
    mocks.create.mockResolvedValue({ id: BOT_ID });
    mocks.write.mockResolvedValue(undefined);
  });
  it('requires a name before creating an assistant', async () => {
    render(<BotPage />);
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
    expect(await screen.findByText('guid.bot.nameRequired')).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('saves a real assistant and its rules before reporting success', async () => {
    render(<BotPage />);
    fireEvent.change(screen.getByLabelText('guid.bot.name'), { target: { value: 'Nova' } });
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
    await waitFor(() => expect(localStorage.getItem(PROFILE_KEY)).toContain('Nova'));
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ id: BOT_ID, agent_id: 'internal-engine' }));
    expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({ assistant_id: BOT_ID }));
  });
  it('reports backend failure without handing off a task', async () => {
    mocks.list.mockRejectedValue(new Error('Backend unavailable'));
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ name: 'Nova', workspace: 'D:/Notes', preferences: '', learning: true })
    );
    render(<BotPage />);
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
    expect(await screen.findByText('Backend unavailable')).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it('shows conversation controls instead of the settings form by default', () => {
    mocks.query = '';
    render(<BotPage />);
    expect(screen.queryByRole('button', { name: 'common.save' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'guid.bot.todo' }));
    expect(mocks.setParams).toHaveBeenCalledWith({ panel: 'todo' });
  });
  it('opens settings by clicking the robot avatar', () => {
    mocks.query = '';
    render(<BotPage />);
    fireEvent.click(screen.getAllByRole('button', { name: 'guid.bot.editProfile' })[0]);
    expect(mocks.setParams).toHaveBeenCalledWith({ panel: 'settings' });
  });
  it('creates a real Bot conversation and hands off the first message', async () => {
    mocks.query = '';
    mocks.hasModel = true;
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ name: 'Nova', preferences: 'Keep it brief', workspace: '', learning: false })
    );
    render(<BotPage />);
    fireEvent.change(screen.getByRole('textbox', { name: 'guid.bot.taskHint' }), {
      target: { value: 'Help me plan today' },
    });
    fireEvent.change(screen.getByLabelText('test-effort'), { target: { value: 'high' } });
    fireEvent.click(screen.getByRole('button', { name: 'common.send' }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/bot/chat/bot-chat-1'));
    expect(mocks.conversationCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        assistant: expect.objectContaining({ id: BOT_ID, conversation_overrides: { thought_level: 'high' } }),
      })
    );
    expect(JSON.parse(sessionStorage.getItem('aionrs_initial_message_bot-chat-1') || '{}').input).toBe(
      'Help me plan today'
    );
  });
  it('preserves the draft if conversation creation fails', async () => {
    mocks.query = '';
    mocks.hasModel = true;
    mocks.conversationCreate.mockRejectedValue(new Error('Connection failed'));
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ name: 'Nova', preferences: '', workspace: '', learning: false })
    );
    render(<BotPage />);
    fireEvent.change(screen.getByRole('textbox', { name: 'guid.bot.taskHint' }), {
      target: { value: 'Keep this draft' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'common.send' }));
    expect(await screen.findByText('Connection failed')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'guid.bot.taskHint' })).toHaveValue('Keep this draft');
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
