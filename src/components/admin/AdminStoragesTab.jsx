import React, { useState } from 'react';
import { HardDrive, Plus, Trash2 } from 'lucide-react';

const STORAGE_TYPES = [
  { id: 'google_drive', label: 'Google Drive (Multi-Account / Folder)' },
  { id: 'cloudinary', label: 'Cloudinary (Raw/PDF Cloud)' },
  { id: 'aws_s3', label: 'AWS S3 / Cloudflare R2 Bucket' },
  { id: 'supabase', label: 'Supabase Storage Bucket' },
  { id: 'onedrive', label: 'Microsoft OneDrive' },
  { id: 'direct_link', label: 'MediaFire / JioCloud / Direct Link Pool' },
];

export default function AdminStoragesTab({ storages, onAdd, onToggle, onDelete }) {
  const [name, setName] = useState('');
  const [providerType, setProviderType] = useState('google_drive');
  const [f1, setF1] = useState('');
  const [f2, setF2] = useState('');
  const [f3, setF3] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    let config = {};
    if (providerType === 'google_drive') {
      config = { accountEmail: f1, folderId: f2, publicBaseUrl: f3 };
    } else if (providerType === 'cloudinary') {
      config = { cloudName: f1, uploadPreset: f2 };
    } else if (providerType === 'supabase') {
      config = { supabaseUrl: f1, bucketName: f2, anonKey: f3 };
    } else if (providerType === 'aws_s3') {
      config = { bucket: f1, region: f2, publicEndpoint: f3 };
    } else {
      config = { baseUrl: f1, notes: f2 };
    }
    await onAdd({ name, provider_type: providerType, config });
    setName('');
    setF1('');
    setF2('');
    setF3('');
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
      >
        <h4 className="text-xs font-bold uppercase text-amber-400 flex items-center gap-1.5">
          <HardDrive className="w-4 h-4" /> Add Cloud Storage / Extra Google Drive
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Label (e.g. Drive #2 or Cloudinary Vault)"
            className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs"
          />
          <select
            value={providerType}
            onChange={(e) => setProviderType(e.target.value)}
            className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs"
          >
            {STORAGE_TYPES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={f1}
            onChange={(e) => setF1(e.target.value)}
            placeholder={
              providerType === 'google_drive'
                ? 'Drive Account Email'
                : providerType === 'cloudinary'
                  ? 'Cloud Name'
                  : providerType === 'supabase'
                    ? 'Supabase URL'
                    : 'Bucket / Base URL'
            }
            className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs"
          />
          <input
            type="text"
            value={f2}
            onChange={(e) => setF2(e.target.value)}
            placeholder={
              providerType === 'google_drive'
                ? 'Folder ID'
                : providerType === 'cloudinary'
                  ? 'Upload Preset'
                  : providerType === 'supabase'
                    ? 'Bucket Name'
                    : 'Region / Notes'
            }
            className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs"
          />
          <input
            type="text"
            value={f3}
            onChange={(e) => setF3(e.target.value)}
            placeholder={providerType === 'supabase' ? 'Anon Key' : 'Public Endpoint (Optional)'}
            className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs"
          />
        </div>

        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Save Storage Node
        </button>
      </form>

      <div className="space-y-2">
        {storages.map((s) => (
          <div
            key={s.id}
            className="p-3.5 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-2"
          >
            <div>
              <div className="font-bold text-sm">{s.name}</div>
              <div className="text-xs text-zinc-400">
                {s.provider_type.toUpperCase()} • {s.is_active ? 'Active' : 'Disabled'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onToggle(s.id, s.is_active)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  s.is_active
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {s.is_active ? 'Enabled' : 'Disabled'}
              </button>
              <button
                onClick={() => onDelete(s.id, s.name)}
                className="p-2 rounded-xl bg-red-500/15 text-red-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}