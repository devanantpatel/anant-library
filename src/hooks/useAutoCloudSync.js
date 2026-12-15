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
  const [syncProgress, setSyncProgress] = useState({
    percent: 0,
    etaText: '',
    stage: '',
  });
  const [lastSyncedAt, setLastSyncedAt] = useState(
    () => localStorage.getItem('anant_last_cloud_sync') || null
  );
  const [driveProfile, setDriveProfile] = useState(() => getSavedDriveProfile());

  const isInitialPullDone = useRef(false);
  const debounceTimer = useRef(null);

  const runWithProgressSteps = async (stages, workFn) => {
    const startTs = Date.now();
    setSyncProgress({ percent: 15, etaText: '~6s left', stage: stages[0] || 'Connecting...' });

    const stepTimer = setInterval(() => {
      setSyncProgress((prev) => {
        if (prev.percent >= 88) return prev;
        const nextPct = Math.min(88, prev.percent + 14);
        const elapsed = (Date.now() - startTs) / 1000;
        const estTotal = elapsed / (nextPct / 100);
        const rem = Math.max(1, Math.ceil(estTotal - elapsed));
        const stageIdx = nextPct < 45 ? 0 : nextPct < 75 ? 1 : 2;
        return {
          percent: nextPct,
          etaText: `~${rem}s left`,
          stage: stages[stageIdx] || stages[stages.length - 1],
        };
      });
    }, 600);

    try {
      const result = await workFn();
      clearInterval(stepTimer);
      setSyncProgress({ percent: 100, etaText: 'Done', stage: 'Synced' });
      return result;
    } catch (err) {
      clearInterval(stepTimer);
      setSyncProgress({ percent: 0, etaText: '', stage: '' });
      throw err;
    }
  };

  const pullFromCloud = useCallback(
    async (silent = true) => {
      if (!isDriveLinked()) return;
      try {
        setSyncState('syncing');
        await runWithProgressSteps(
          ['Checking Google Drive...', 'Downloading library state...', 'Merging books & notes...'],
          async () => {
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
          }
        );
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
      await runWithProgressSteps(
        ['Preparing library snapshot...', 'Uploading to Google Drive...', 'Finalizing sync...'],
        async () => {
          const snapshot = await exportAnantLibrarySnapshot();
          const res = await backupToGoogleDrive(snapshot, { silent });
          setDriveProfile(getSavedDriveProfile());
          setLastSyncedAt(res.syncedAt);
        }
      );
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
    await runWithProgressSteps(
      ['Authorizing Google Drive...', 'Syncing your bookshelf...', 'Updating local library...'],
      async () => {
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
      }
    );
    setSyncState('synced');
  };

  const unlinkDrive = () => {
    disconnectGoogleDrive();
    setDriveProfile(null);
    setSyncState('unlinked');
    setSyncProgress({ percent: 0, etaText: '', stage: '' });
    setLastSyncedAt(null);
  };

  return {
    syncState,
    syncProgress,
    lastSyncedAt,
    driveProfile,
    connectAndSyncNow,
    syncNowManual: () => pushToCloud(false),
    unlinkDrive,
  };
}