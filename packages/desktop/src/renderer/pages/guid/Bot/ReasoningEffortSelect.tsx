// Reasoning effort control by qrylym99, 2026-12-14. Apache-2.0.
import React from 'react';
import { Select, Tooltip } from '@arco-design/web-react';
import { useTranslation } from 'react-i18next';
const ReasoningEffortSelect: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <Tooltip content={t('guid.reasoningHint')}>
      <Select
        size='small'
        aria-label={t('agent.thoughtLevel.label')}
        value={value}
        onChange={onChange}
        bordered={false}
        className='w-110px shrink-0'
        options={[
          { value: '', label: t('settings.modelSettingAuto') },
          { value: 'low', label: 'Low' },
          { value: 'medium', label: 'Medium' },
          { value: 'high', label: 'High' },
        ]}
      />
    </Tooltip>
  );
};
export default ReasoningEffortSelect;
