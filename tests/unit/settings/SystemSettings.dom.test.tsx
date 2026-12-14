vi.mock('@/renderer/pages/settings/ModeSettings/CustomProviderForm', () => ({ default: () => <div /> }));
/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 * Modified by qrylym99 on 2026-12-13: verify unified settings tabs and deep links.
 */

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import SystemSettings from '@/renderer/pages/settings/SystemSettings';
import ModeSettings from '@/renderer/pages/settings/ModeSettings';
vi.mock('@/renderer/pages/settings/ModeSettings/ProviderList', () => ({
  default: () => <div data-testid='provider-list'>ProviderList</div>,
}));

const mockUseLocation = vi.fn();
const mockUseSearchParams = vi.fn();
const mockSetSearchParams = vi.fn();

vi.mock('react-router-dom', () => ({
  useLocation: () => mockUseLocation(),
  useSearchParams: () => mockUseSearchParams(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/renderer/components/settings/SettingsModal/contents/ModelModalContent', () => ({
  default: () => <div data-testid='model-modal-content'>ModelModalContent</div>,
}));

vi.mock('@/renderer/components/settings/SettingsModal/contents/AppearanceModalContent', () => ({
  default: () => <div data-testid='appearance-modal-content'>AppearanceModalContent</div>,
}));

vi.mock('@/renderer/components/settings/SettingsModal/contents/SystemModalContent', () => ({
  default: () => <div data-testid='system-modal-content'>SystemModalContent</div>,
}));

vi.mock('@/renderer/components/settings/SettingsModal/contents/AboutModalContent', () => ({
  default: () => <div data-testid='about-modal-content'>AboutModalContent</div>,
}));

vi.mock('@/renderer/pages/settings/components/SettingsPageWrapper', () => ({
  default: ({ children, contentClassName }: { children: React.ReactNode; contentClassName?: string }) => (
    <div data-testid='settings-page-wrapper' {...(contentClassName ? { 'data-content-class': contentClassName } : {})}>
      {children}
    </div>
  ),
}));

describe('SystemSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders SystemModalContent when pathname is not /settings/about', () => {
    mockUseLocation.mockReturnValue({ pathname: '/settings/system' });
    render(<SystemSettings />);
    expect(screen.getByTestId('system-modal-content')).toBeInTheDocument();
    expect(screen.queryByTestId('about-modal-content')).not.toBeInTheDocument();
  });

  it('renders AboutModalContent when pathname is /settings/about', () => {
    mockUseLocation.mockReturnValue({ pathname: '/settings/about' });
    render(<SystemSettings />);
    expect(screen.getByTestId('about-modal-content')).toBeInTheDocument();
    expect(screen.queryByTestId('system-modal-content')).not.toBeInTheDocument();
  });

  it('applies max-w-640px contentClassName for about page', () => {
    mockUseLocation.mockReturnValue({ pathname: '/settings/about' });
    render(<SystemSettings />);
    const wrapper = screen.getByTestId('settings-page-wrapper');
    expect(wrapper).toHaveAttribute('data-content-class', 'max-w-640px');
  });

  it('does not apply contentClassName for system page', () => {
    mockUseLocation.mockReturnValue({ pathname: '/settings/system' });
    render(<SystemSettings />);
    const wrapper = screen.getByTestId('settings-page-wrapper');
    expect(wrapper).not.toHaveAttribute('data-content-class');
  });

  it('wraps content in SettingsPageWrapper', () => {
    mockUseLocation.mockReturnValue({ pathname: '/settings/system' });
    render(<SystemSettings />);
    expect(screen.getByTestId('settings-page-wrapper')).toBeInTheDocument();
  });
});

describe('Personal settings center', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSearchParams.mockReturnValue([new URLSearchParams(), mockSetSearchParams]);
  });

  it('opens model settings first without mounting unrelated preference panels', async () => {
    render(<ModeSettings />);
    expect(await screen.findByTestId('provider-list')).toBeInTheDocument();
    expect(screen.queryByTestId('system-modal-content')).not.toBeInTheDocument();
    expect(screen.queryByTestId('appearance-modal-content')).not.toBeInTheDocument();
  });

  it('opens common preferences from a direct link', async () => {
    mockUseSearchParams.mockReturnValue([new URLSearchParams('tab=preferences'), mockSetSearchParams]);
    render(<ModeSettings />);
    expect(await screen.findByTestId('system-modal-content')).toBeInTheDocument();
    expect(screen.queryByTestId('provider-list')).not.toBeInTheDocument();
  });

  it('opens appearance preferences from a direct link', async () => {
    mockUseSearchParams.mockReturnValue([new URLSearchParams('tab=appearance'), mockSetSearchParams]);
    render(<ModeSettings />);
    expect(await screen.findByTestId('appearance-modal-content')).toBeInTheDocument();
  });

  it('falls back to model settings for an unsupported tab', async () => {
    mockUseSearchParams.mockReturnValue([new URLSearchParams('tab=unknown'), mockSetSearchParams]);
    render(<ModeSettings />);
    expect(await screen.findByTestId('provider-list')).toBeInTheDocument();
    expect(mockSetSearchParams).not.toHaveBeenCalled();
  });

  it('keeps the default model page focused on providers without duplicate preference tabs', async () => {
    render(<ModeSettings />);
    await screen.findByTestId('provider-list');
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(mockSetSearchParams).not.toHaveBeenCalled();
  });
});
