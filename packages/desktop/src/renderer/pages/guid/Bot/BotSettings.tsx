// Personal Bot settings by qrylym99, 2026-12-14. Apache-2.0.
import React, { useRef, useState } from 'react';
import { Alert, Button, Form, Input, Upload } from '@arco-design/web-react';
import { Robot } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import type { BotProfile } from './botProfile';
import styles from './Bot.module.css';
type Props = {
  profile: BotProfile;
  onChange: (profile: BotProfile) => void;
  busy: boolean;
  error: string;
  onSave: () => Promise<void>;
};
const BotSettings: React.FC<Props> = ({ profile, onChange, busy, error, onSave }) => {
  const { t } = useTranslation();
  const [imageError, setImageError] = useState('');
  const latest = useRef(profile);
  latest.current = profile;
  return (
    <Form layout='vertical'>
      {(error || imageError) && <Alert type='error' content={imageError || error} />}
      <Form.Item label={t('guid.bot.avatar')}>
        <div className={styles.avatarEditor}>
          {profile.avatar ? (
            <img className={styles.avatarImage} src={profile.avatar} alt={profile.name} />
          ) : (
            <Robot size={56} />
          )}
        </div>
        <Upload
          accept='image/png,image/jpeg,image/webp'
          showUploadList={false}
          beforeUpload={(file) => {
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
              setImageError(t('guid.bot.imageError'));
              return false;
            }
            const reader = new FileReader();
            reader.addEventListener('load', () => {
              setImageError('');
              onChange({ ...latest.current, avatar: String(reader.result) });
            });
            reader.addEventListener('error', () => setImageError(t('guid.bot.imageError')));
            reader.readAsDataURL(file);
            return false;
          }}
        >
          <Button>{t('guid.bot.changeAvatar')}</Button>
        </Upload>
        <Button type='text' onClick={() => onChange({ ...profile, avatar: undefined })}>
          {t('guid.bot.resetAvatar')}
        </Button>
      </Form.Item>
      <Form.Item label={t('guid.bot.name')} required>
        <Input
          aria-label={t('guid.bot.name')}
          maxLength={80}
          value={profile.name}
          onChange={(name) => onChange({ ...profile, name })}
        />
      </Form.Item>
      <Form.Item label={t('guid.bot.traits')}>
        <Input.TextArea
          maxLength={12000}
          autoSize={{ minRows: 5, maxRows: 12 }}
          value={profile.preferences}
          onChange={(preferences) => onChange({ ...profile, preferences })}
          placeholder={t('guid.bot.preferencesHint')}
        />
      </Form.Item>
      <Button type='primary' loading={busy} onClick={() => void onSave()}>
        {t('common.save')}
      </Button>
    </Form>
  );
};
export default BotSettings;
