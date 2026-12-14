// Persistent space shortcuts by qrylym99, 2026-12-14. Apache-2.0.
import React, { useState } from 'react';
import { Button, Tooltip } from '@arco-design/web-react';
import { ApplicationOne, Plus, Right } from '@icon-park/react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/renderer/hooks/context/AuthContext';
import { useLibrary } from './useLibrary';
import { libraryStorageKey } from './libraryStore';
import styles from './Library.module.css';

const SpaceShortcuts: React.FC<{ userId: string; collapsed: boolean }> = ({ userId, collapsed }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { items } = useLibrary(libraryStorageKey(userId));
  const [expanded, setExpanded] = useState(true);
  const spaces = items.filter((item) => item.kind === 'space');
  if (collapsed)
    return (
      <Tooltip content={t('guid.library.spaces')} position='right'>
        <Button
          type='text'
          className='!w-full'
          icon={<ApplicationOne />}
          aria-label={t('guid.library.spaces')}
          onClick={() => void navigate('/library?category=spaces')}
        />
      </Tooltip>
    );
  return (
    <section className={styles.siderSpaces}>
      <div className={styles.siderSpaceHeading}>
        <Button type='text' aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {t('guid.library.spaces')}
          <Right size={11} className={expanded ? 'rotate-90' : ''} />
        </Button>
        <Tooltip content={t('guid.library.openSpaces')}>
          <Button
            type='text'
            size='mini'
            icon={<Plus size={13} />}
            aria-label={t('guid.library.openSpaces')}
            onClick={() => void navigate('/library?category=spaces')}
          />
        </Tooltip>
      </div>
      {expanded && (
        <div className={styles.siderSpaceItems}>
          {spaces.length ? (
            spaces.map((item) => (
              <Button
                type='text'
                key={item.id}
                onClick={() => void navigate(`/library?category=spaces&space=${encodeURIComponent(item.id)}`)}
              >
                <ApplicationOne size={15} />
                <span>{item.name}</span>
              </Button>
            ))
          ) : (
            <Button type='text' onClick={() => void navigate('/library?category=spaces')}>
              {t('guid.library.noSpaces')}
            </Button>
          )}
        </div>
      )}
    </section>
  );
};
const LibrarySpacesSection: React.FC<{ collapsed: boolean }> = ({ collapsed }) => {
  const { user } = useAuth();
  return <SpaceShortcuts key={user?.id ?? 'desktop'} userId={user?.id ?? 'desktop'} collapsed={collapsed} />;
};
export default LibrarySpacesSection;
