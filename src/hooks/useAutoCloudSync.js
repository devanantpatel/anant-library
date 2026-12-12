import { useState, useEffect, useRef, useCallback } from 'react';
import {
  isDriveLinked,
  getSavedDriveProfile,
  connectGoogleDrive,
  backupToGoogleDrive,
  restoreFromGoogleDrive,
  disconnectGoogleDrive,
} from '../services/googleDriveSync';
import {
  exportAnantLibrarySnapshot,
  importAnantLibrarySnapshot,
} from '../services/localBackupBridge';

export function useAutoCloudSync({ syncTriggerKey, onRestored }) {
  const [syncState, setSyncState] = useState(() =>
    isDriveLinked() ? 'syncing' : 'unlinked'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState(
    () => localStorage.getItem('anant_last_cloud_sync') || null
  );
  const [driveProfile, setDriveProfile] = useState(() => getSavedDriveProfile());

  const isInitialPullDone = useRef(false);
  const debounceTimer = useRef(null);

  const pullFromCloud = useCallback(
    async (silent = true) => {
      if (!isDriveLinked()) return;
      try {
        setSyncState('syncing');
        const cloudRes = await restoreFromGoogleDrive({ silent });
        setDriveProfile(getSavedDriveProfile());

        if (cloudRes?.data?.exportedAt) {
          const localLast = localStorage.getItem('anant_last_cloud_sync');
          const cloudTime = new Date(cloudRes.data.exportedAt).getTime();
          const localTime = localLast ? new Date(localLast).getTime() : 0;

          if (cloudTime > localTime) {
            await importAnantLibrarySnapshot(cloudRes.data);
            localStorage.setItem('anant_last_cloud_sync', cloudRes.data.exportedAt);
            setLastSyncedAt(cloudRes.data.exportedAt);
            await onRestored?.();
          }
        }
        setSyncState('synced');
      } catch {
        setSyncState('needs_reconnect');
      }
    },
    [onRestored]
  );

  const pushToCloud = useCallback(async (silent = true) => {
    if (!isDriveLinked()) return;
    try {
      setSyncState('syncing');
      const snapshot = await exportAnantLibrarySnapshot();
      const res = await backupToGoogleDrive(snapshot, { silent });
      setDriveProfile(getSavedDriveProfile());
      setLastSyncedAt(res.syncedAt);
      setSyncState('synced');
    } catch {
      setSyncState('needs_reconnect');
    }
  }, []);

  useEffect(() => {
    if (!isDriveLinked() || isInitialPullDone.current) return;
    const timer = setTimeout(() => {
      isInitialPullDone.current = true;
      pullFromCloud(true);
    }, 1500);
    return () => clearTimeout(timer);
  }, [pullFromCloud]);

  useEffect(() => {
    if (!isDriveLinked() || !isInitialPullDone.current) return;
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      pushToCloud(true);
    }, 3000);
    return () => clearTimeout(debounceTimer.current);
  }, [syncTriggerKey, pushToCloud]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isDriveLinked()) {
        pullFromCloud(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [pullFromCloud]);

  const connectAndSyncNow = async () => {
    setSyncState('syncing');
    await connectGoogleDrive({ silent: false });
    setDriveProfile(getSavedDriveProfile());
    isInitialPullDone.current = true;

    const cloudRes = await restoreFromGoogleDrive({ silent: true });
    const localLast = localStorage.getItem('anant_last_cloud_sync');
    const localTime = localLast ? new Date(localLast).getTime() : 0;
    const cloudTime = cloudRes?.data?.exportedAt
      ? new Date(cloudRes.data.exportedAt).getTime()
      : 0;

    if (cloudTime > localTime) {
      await importAnantLibrarySnapshot(cloudRes.data);
      localStorage.setItem('anant_last_cloud_sync', cloudRes.data.exportedAt);
      setLastSyncedAt(cloudRes.data.exportedAt);
      await onRestored?.();
    } else {
      await pushToCloud(true);
    }
    setSyncState('synced');
  };

  const unlinkDrive = () => {
    disconnectGoogleDrive();
    setDriveProfile(null);
    setSyncState('unlinked');
    setLastSyncedAt(null);
  };

  return {
    syncState,
    lastSyncedAt,
    driveProfile,
    connectAndSyncNow,
    syncNowManual: () => pushToCloud(false),
    unlinkDrive,
  };
}