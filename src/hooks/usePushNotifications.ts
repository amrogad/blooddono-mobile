import { useEffect } from 'react';

import { registerForPushNotificationsAsync } from '@/services/pushNotifications';
import { savePushToken } from '@/services/profileService';

export function usePushNotifications(userId?: string) {
  useEffect(() => {
    if (!userId) return;
    let active = true;
    registerForPushNotificationsAsync()
      .then((token) => {
        if (token && active) return savePushToken(userId, token);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);
}
