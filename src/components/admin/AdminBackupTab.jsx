import React, { useState } from 'react';
import { DatabaseBackup, Download, Upload, CloudUpload } from 'lucide-react';

export default function AdminBackupTab({
  onDownloadOffline,
  onRestoreOffline,
  onUploadOnlineDrive,
}) {
  const [restoreMode, setRestoreMode] = useState('merge');

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
        <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase">
          <DatabaseBackup className="w-4 h-4" /> Offline JSON Backup &amp; Restore
        </div>
        <p className="text-xs text-zinc-400">
          Export all users, books, and storage configs as a local JSON file, or restore anytime.
        </p>
        <button
          onClick={onDownloadOffline}
          className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4 text-emerald-400" /> Download Full Offline Backup
        </button>

        <div className="pt-3 border-t border-zinc-800 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span>Restore Strategy:</span>
            <select
              value={restoreMode}
              onChange={(e) => setRestoreMode(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-700"
            >
              <option value="merge">Merge (Safe Upsert)</option>
              <option value="overwrite">Overwrite All Data</option>
            </select>
          </div>
          <label className="w-full py-2.5 rounded-xl border border-dashed border-amber-500/40 hover:bg-amber-500/10 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4 text-amber-400" />
            <span>Select .JSON Backup to Restore</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => onRestoreOffline(e, restoreMode)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
        <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs uppercase">
          <CloudUpload className="w-4 h-4" /> Online Cloud Snapshot (Google Drive)
        </div>
        <p className="text-xs text-zinc-400">
          Save a timestamped full-database backup directly to your linked Admin Google Drive.
        </p>
        <button
          onClick={onUploadOnlineDrive}
          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <CloudUpload className="w-4 h-4" /> Backup to Google Drive Now
        </button>
      </div>
    </div>
  );
}