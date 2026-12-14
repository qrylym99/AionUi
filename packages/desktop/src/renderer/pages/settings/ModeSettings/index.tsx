/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 * Modified by qrylym99 on 2026-12-13: unified personal settings center.
 */

import React, { Suspense } from 'react';
import { Spin } from '@arco-design/web-react';
import { useSearchParams } from 'react-router-dom';
import SettingsPageWrapper from '../components/SettingsPageWrapper';
import ProviderList from './ProviderList';
const SystemModalContent = React.lazy(
  () => import('@/renderer/components/settings/SettingsModal/contents/SystemModalContent')
);
const AppearanceModalContent = React.lazy(
  () => import('@/renderer/components/settings/SettingsModal/contents/AppearanceModalContent')
);
const ModeSettings: React.FC = () => {
  const [params] = useSearchParams();
  const tab = params.get('tab');
  return (
    <SettingsPageWrapper contentClassName='max-w-1000px'>
      {tab === 'preferences' ? (
        <Suspense fallback={<Spin />}>
          <SystemModalContent />
        </Suspense>
      ) : tab === 'appearance' ? (
        <Suspense fallback={<Spin />}>
          <AppearanceModalContent />
        </Suspense>
      ) : (
        <ProviderList />
      )}
    </SettingsPageWrapper>
  );
};
export default ModeSettings;
