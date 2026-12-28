import { useTranslation } from 'react-i18next';

import { send } from '@actual-app/core/platform/client/connection';

import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';

const NOTICE_TIMEOUT_MS = 10000;

/** Says what was done and offers to take back all of its steps at once. */
export function useUndoNotice() {
  const { t } = useTranslation();
  const dispatch = useDispatch();

  return (message: string, steps: number) => {
    dispatch(
      addNotification({
        notification: {
          type: 'message',
          message,
          timeout: NOTICE_TIMEOUT_MS,
          button: {
            title: t('Undo'),
            action: async () => {
              for (let step = 0; step < steps; step++) {
                await send('undo');
              }
            },
          },
        },
      }),
    );
  };
}
