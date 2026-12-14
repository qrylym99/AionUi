import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import CustomProviderForm from '@/renderer/pages/settings/ModeSettings/CustomProviderForm';
const mocks = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), fetch: vi.fn() }));
vi.mock('@/common', () => ({
  ipcBridge: {
    mode: {
      listProviders: { invoke: mocks.list },
      createProvider: { invoke: mocks.create },
      fetchModelList: { invoke: mocks.fetch },
    },
  },
}));
vi.mock('swr', () => ({ mutate: vi.fn() }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
const fill = () => {
  for (const [label, value] of [
    ['Provider ID', 'gateway'],
    ['guid.customApi.name', 'Gateway'],
    ['guid.customApi.url', 'https://example.invalid/v1'],
    ['guid.customApi.key', 'test-key'],
    ['guid.customApi.models', 'model-a'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
};
describe('Custom model API form', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.list.mockResolvedValue([]);
    mocks.create.mockResolvedValue({});
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({
        matches: false,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    });
  });
  it('does not contact a gateway when typing or rendering', () => {
    render(<CustomProviderForm />);
    fill();
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('saves through the provider backend and clears the visible key', async () => {
    render(<CustomProviderForm />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
    expect(await screen.findByText('guid.customApi.saved')).toBeInTheDocument();
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ id: 'gateway', models: ['model-a'] }));
    expect(screen.getByLabelText('guid.customApi.key')).toHaveValue('');
  });
  it('does not overwrite an existing provider ID', async () => {
    mocks.list.mockResolvedValue([{ id: 'gateway' }]);
    render(<CustomProviderForm />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'common.save' }));
    expect(await screen.findByText('guid.customApi.duplicate')).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('allows manual model IDs when catalog discovery fails', async () => {
    mocks.fetch.mockRejectedValue(new Error('not supported'));
    render(<CustomProviderForm />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'guid.customApi.fetch' }));
    await waitFor(() => expect(screen.getByText('guid.customApi.fetchFailed')).toBeInTheDocument());
    expect(screen.getByLabelText('guid.customApi.models')).toHaveValue('model-a');
  });
});
