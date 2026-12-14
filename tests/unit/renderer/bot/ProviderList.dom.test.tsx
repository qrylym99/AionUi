// Compact model settings tests by qrylym99, 2026-12-14. Apache-2.0.
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProviderList from '@/renderer/pages/settings/ModeSettings/ProviderList';

const { update, reload, editOpen } = vi.hoisted(() => ({ update: vi.fn(), reload: vi.fn(), editOpen: vi.fn() }));
vi.mock('@/common', () => ({ ipcBridge: { mode: { updateProvider: { invoke: update } } } }));
vi.mock('@/renderer/hooks/agent/useModelProviderList', () => ({
  useProvidersQuery: () => ({
    data: [
      {
        id: 'provider-a',
        name: 'Study gateway',
        platform: 'custom',
        api_key: 'private-review-key',
        models: ['model-a'],
        model_enabled: {},
      },
    ],
    mutate: reload,
  }),
}));
vi.mock('@/renderer/pages/settings/components/EditModeModal', () => ({
  default: { useModal: () => [{ open: editOpen, close: vi.fn() }, null] },
}));
vi.mock('@/renderer/pages/settings/ModeSettings/CustomProviderForm', () => ({
  default: () => <div>custom-provider-editor</div>,
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@arco-design/web-react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@arco-design/web-react')>();
  return { ...actual, Message: { error: vi.fn() } };
});

describe('compact model provider list', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    update.mockResolvedValue(undefined);
    reload.mockResolvedValue(undefined);
  });
  it('shows providers without exposing API keys or the full creation form', () => {
    render(<ProviderList />);
    expect(screen.getByText('Study gateway')).toBeInTheDocument();
    expect(screen.queryByText('private-review-key')).not.toBeInTheDocument();
    expect(screen.queryByText('custom-provider-editor')).not.toBeInTheDocument();
  });
  it('opens the creation form only after the user chooses to add a provider', () => {
    render(<ProviderList />);
    fireEvent.click(screen.getByRole('button', { name: 'guid.models.addProvider' }));
    expect(screen.getByText('custom-provider-editor')).toBeInTheDocument();
  });
  it('keeps edit connected to the existing provider editor', () => {
    render(<ProviderList />);
    fireEvent.click(screen.getByRole('button', { name: 'common.edit' }));
    expect(editOpen).toHaveBeenCalledWith({ data: expect.objectContaining({ id: 'provider-a' }) });
  });
  it('saves enabled models through the provider API instead of a cosmetic switch', async () => {
    render(<ProviderList />);
    fireEvent.click(screen.getByRole('switch', { name: 'guid.models.enableProvider' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'provider-a', model_enabled: { 'model-a': false } })
      )
    );
    expect(reload).toHaveBeenCalled();
  });
});
