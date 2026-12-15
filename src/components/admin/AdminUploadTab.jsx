import React, { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  Link2,
  Sparkles,
  HardDrive,
  CheckCircle2,
  ImagePlus,
  BookOpen,
  Eye,
  X,
  Clock,
} from 'lucide-react';
import {
  optimizePdfIfNeeded,
  lookupBookMetadata,
  uploadToPersonalGoogleDrive,
  uploadToCloudinary,
  uploadToSupabaseBucket,
  compressCoverImageToDataUrl,
} from '../../services/multiStorageUploader';
import { downloadExternalBookBlob } from '../../services/externalBooksApi';
import { subscribeTransfers, formatBytes } from '../../services/transferTracker';
import { normalizeCategoryLabel } from '../../config/bookCategories';
import CategorySelector from '../common/CategorySelector';
import ReaderWorkspace from '../reader/ReaderWorkspace';

export default function AdminUploadTab({ session, storages, existingCategories = [], onUploaded }) {
  const { user, googleToken, linkUserGoogleDrive } = session;

  const [selectedTarget, setSelectedTarget] = useState('personal_drive');
  const [selectedFile, setSelectedFile] = useState(null);
  const [directUrl, setDirectUrl] = useState('');

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Other');
  const [format, setFormat] = useState('pdf');

  const [coverFile, setCoverFile] = useState(null);
  const [coverLocalPreview, setCoverLocalPreview] = useState('');
  const [coverUrl, setCoverUrl] = useState('');

  const [stepLabel, setStepLabel] = useState('');
  const [compressionStats, setCompressionStats] = useState('');
  const [activeTransfers, setActiveTransfers] = useState([]);
  const [status, setStatus] = useState({ type: '', text: '' });
  const [uploading, setUploading] = useState(false);

  const [previewBookObj, setPreviewBookObj] = useState(null);
  const transferStartRef = useRef(0);

  useEffect(() => {
    return subscribeTransfers((list) => {
      if (list.length > 0 && !transferStartRef.current) {
        transferStartRef.current = Date.now();
      } else if (list.length === 0) {
        transferStartRef.current = 0;
      }
      setActiveTransfers(list);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (coverLocalPreview) URL.revokeObjectURL(coverLocalPreview);
    };
  }, [coverLocalPreview]);

  const effectiveCoverSrc = coverLocalPreview || coverUrl.trim();

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus({ type: '', text: '' });
    setCompressionStats('');
    setSelectedFile(file);
    setFormat(file.name.toLowerCase().endsWith('.epub') ? 'epub' : 'pdf');

    const meta = await lookupBookMetadata(file.name);
    setTitle(meta.title);
    if (meta.author) setAuthor(meta.author);
    if (meta.coverUrl && !coverFile) setCoverUrl(meta.coverUrl);
  };

  const handleCoverFilePick = (e) => {
    const img = e.target.files?.[0];
    if (!img) return;
    if (coverLocalPreview) URL.revokeObjectURL(coverLocalPreview);
    setCoverFile(img);
    setCoverLocalPreview(URL.createObjectURL(img));
  };

  const clearCoverImage = () => {
    if (coverLocalPreview) URL.revokeObjectURL(coverLocalPreview);
    setCoverFile(null);
    setCoverLocalPreview('');
    setCoverUrl('');
  };

  const handleOpenContentPreview = async () => {
    if (!selectedFile && !directUrl.trim()) {
      setStatus({
        type: 'error',
        text: 'Select a PDF/EPUB file or enter a direct link first to preview its content.',
      });
      return;
    }

    if (selectedFile) {
      setPreviewBookObj({
        id: 'live_preview_book',
        title: title.trim() || selectedFile.name,
        author: author.trim() || 'Preview Author',
        format,
        fileBlob: selectedFile,
        coverUrl: effectiveCoverSrc,
      });
    } else if (directUrl.trim()) {
      try {
        setStepLabel('Fetching remote book for preview...');
        const blob = await downloadExternalBookBlob(
          directUrl.trim(),
          title.trim() || 'Remote Book Preview'
        );
        const typedBlob = new Blob([blob], {
          type: format === 'pdf' ? 'application/pdf' : 'application/epub+zip',
        });
        setPreviewBookObj({
          id: 'live_preview_url',
          title: title.trim() || 'Remote Book Preview',
          author: author.trim() || 'Preview Author',
          format,
          fileBlob: typedBlob,
          coverUrl: effectiveCoverSrc,
        });
      } catch (err) {
        setStatus({ type: 'error', text: err.message || 'Unable to load preview URL.' });
      } finally {
        setStepLabel('');
      }
    }
  };

  const uploadSingleAsset = async (assetFile, targetId) => {
    if (targetId === 'personal_drive') {
      return uploadToPersonalGoogleDrive({
        file: assetFile,
        googleToken,
        folderId: user?.linked_drive_folder_id,
        onProgress: setStepLabel,
      });
    }

    const node = storages.find((s) => s.id === targetId);
    if (!node) throw new Error('Selected storage node not found.');
    const cfg = node.config || {};

    if (node.provider_type === 'google_drive') {
      return {
        ...(await uploadToPersonalGoogleDrive({
          file: assetFile,
          googleToken,
          folderId: cfg.folderId,
          onProgress: setStepLabel,
        })),
        providerId: node.id,
      };
    }
    if (node.provider_type === 'cloudinary') {
      return {
        ...(await uploadToCloudinary({
          file: assetFile,
          publicConfig: cfg,
          onProgress: setStepLabel,
        })),
        providerId: node.id,
      };
    }
    if (node.provider_type === 'supabase') {
      return {
        ...(await uploadToSupabaseBucket({
          file: assetFile,
          publicConfig: cfg,
          onProgress: setStepLabel,
        })),
        providerId: node.id,
      };
    }
    throw new Error(`Direct browser upload not supported for ${node.provider_type}.`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', text: '' });

    try {
      setUploading(true);
      let uploadResult = null;
      let providerId = null;

      if (selectedTarget === 'direct_link') {
        if (!directUrl.trim()) throw new Error('Please paste a valid direct download URL.');
        uploadResult = {
          fileUrl: directUrl.trim(),
          externalRefId: '',
          storageType: 'direct_link',
          fileSizeBytes: 0,
        };
      } else {
        if (!selectedFile) throw new Error('Please choose a PDF or EPUB file first.');
        const opt = await optimizePdfIfNeeded(selectedFile, setStepLabel);
        if (opt.compressed) {
          const savedMb = ((opt.originalBytes - opt.finalBytes) / (1024 * 1024)).toFixed(2);
          setCompressionStats(`Browser compressed: saved ${savedMb} MB`);
        }

        const uploadedBook = await uploadSingleAsset(opt.file, selectedTarget);
        uploadResult = uploadedBook;
        providerId = uploadedBook.providerId || null;
      }

      let finalCoverUrl = coverUrl.trim();
      if (coverFile) {
        if (selectedTarget === 'direct_link') {
          setStepLabel('Optimizing cover image...');
          finalCoverUrl = await compressCoverImageToDataUrl(coverFile);
        } else {
          setStepLabel('Uploading cover image to storage...');
          const uploadedCover = await uploadSingleAsset(coverFile, selectedTarget);
          finalCoverUrl = uploadedCover.fileUrl;
        }
      }

      const finalCategory = normalizeCategoryLabel(category);
      setStepLabel('Saving book record to AnantLibrary...');
      const res = await fetch('/api/books-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit-book',
          googleAccessToken: googleToken || undefined,
          userEmail: user?.email,
          title,
          author,
          category: finalCategory,
          format,
          file_size_bytes: uploadResult.fileSizeBytes,
          cover_url: finalCoverUrl,
          file_url: uploadResult.fileUrl,
          storage_provider_id: providerId,
          storage_type: uploadResult.storageType,
          external_ref_id: uploadResult.externalRefId,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Publish failed');

      const createdBook = data.book || {
        id: data.bookId || Date.now(),
        title,
        author: author || 'Admin',
        category: finalCategory,
        format,
        cover_url: finalCoverUrl,
        file_url: uploadResult.fileUrl,
        storage_type: uploadResult.storageType,
        approval_status: 'approved',
        publisher_role: 'admin',
        submitter_name: user?.full_name || 'Admin',
        submitter_email: user?.email,
      };

      setStatus({ type: 'success', text: 'Book & cover uploaded and added to shelf!' });
      setSelectedFile(null);
      setDirectUrl('');
      setTitle('');
      setAuthor('');
      clearCoverImage();
      onUploaded?.(createdBook);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
      setStepLabel('');
    }
  };

  const getEtaLabel = (tr) => {
    if (!tr || !tr.totalBytes || tr.loadedBytes <= 0 || !transferStartRef.current) {
      return 'Estimating time...';
    }
    const elapsed = Math.max(0.5, (Date.now() - transferStartRef.current) / 1000);
    const rate = tr.loadedBytes / elapsed;
    if (rate <= 0) return 'Calculating...';
    const remSec = Math.ceil(Math.max(0, tr.totalBytes - tr.loadedBytes) / rate);
    return remSec < 60 ? `~${remSec}s left` : `~${Math.floor(remSec / 60)}m ${remSec % 60}s left`;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-5 xl:order-2 xl:sticky xl:top-6">
        <div className="p-5 rounded-3xl bg-gradient-to-b from-amber-950/35 via-zinc-900 to-zinc-950 border border-amber-500/25 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Eye className="w-4 h-4" /> Live Bookshelf Preview
            </span>
            <span className="text-[11px] text-zinc-400">Click book to read content</span>
          </div>

          <div className="pt-2 pb-1 flex flex-col items-center">
            <button
              type="button"
              onClick={handleOpenContentPreview}
              title="Click to inspect book content in reader"
              className="group relative w-40 sm:w-44 aspect-[2/3] rounded-r-2xl rounded-l-md overflow-hidden shadow-2xl border border-amber-400/30 bg-gradient-to-br from-amber-800 via-stone-800 to-zinc-900 flex flex-col justify-between text-left transition-transform duration-200 hover:-translate-y-1.5 cursor-pointer"
            >
              <div className="absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/60 via-white/15 to-transparent z-10 pointer-events-none" />

              {effectiveCoverSrc ? (
                <img
                  src={effectiveCoverSrc}
                  alt={title || 'Book Cover Preview'}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="p-4 pl-5 flex flex-col justify-between h-full">
                  <span className="inline-block self-start px-2 py-0.5 rounded bg-black/40 text-[10px] font-bold uppercase text-amber-300">
                    {format}
                  </span>
                  <div className="space-y-1">
                    <p className="font-bold text-sm text-amber-50 line-clamp-3 leading-snug">
                      {title.trim() || 'Book Title Preview'}
                    </p>
                    <p className="text-[11px] text-amber-200/75 truncate">
                      {author.trim() || 'Author Name'}
                    </p>
                  </div>
                </div>
              )}

              <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition flex items-center justify-center z-20 p-3 text-center">
                <span className="px-3 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-xs font-bold flex items-center gap-1.5 shadow-lg">
                  <BookOpen className="w-3.5 h-3.5" /> Read Preview
                </span>
              </div>
            </button>

            <div className="w-64 sm:w-72 h-3.5 rounded-full bg-gradient-to-b from-amber-700 to-amber-950 shadow-lg border-t border-amber-500/40 -mt-1" />
          </div>

          <div className="p-3.5 rounded-2xl bg-zinc-950/75 border border-zinc-800/90 space-y-1 text-center">
            <h4 className="font-bold text-sm sm:text-base text-zinc-100 truncate">
              {title.trim() || 'Untitled Book'}
            </h4>
            <p className="text-xs text-zinc-400 truncate">
              {author.trim() || 'Unknown Author'} •{' '}
              <span className="text-amber-400">{normalizeCategoryLabel(category)}</span>
            </p>
            <div className="pt-1 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
              <span className="uppercase px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800">
                {format}
              </span>
              {selectedFile && <span>{formatBytes(selectedFile.size)}</span>}
              <span>• {selectedTarget === 'personal_drive' ? 'Google Drive' : selectedTarget}</span>
            </div>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="xl:col-span-7 xl:order-1 p-5 sm:p-6 rounded-3xl bg-zinc-900 border border-zinc-800 space-y-4"
      >
        <div>
          <h3 className="text-base font-bold text-amber-400">Admin Direct Book Publisher</h3>
          <p className="text-xs text-zinc-400">
            Upload book + cover image to Drive/Cloud with real-time percentage, ETA &amp; custom category
          </p>
        </div>

        {status.text && (
          <div
            className={`p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
              status.type === 'error'
                ? 'bg-red-500/15 border-red-500/30 text-red-300'
                : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {status.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{status.text}</span>
          </div>
        )}

        {(uploading || stepLabel || activeTransfers.length > 0) && (
          <div className="p-4 rounded-2xl bg-zinc-950 border border-amber-500/40 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-amber-400 animate-pulse">
                {activeTransfers[0]?.title || stepLabel || 'Preparing transfer...'}
              </span>
              <span className="font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                {activeTransfers[0]?.totalBytes > 0
                  ? `${activeTransfers[0].percent}%`
                  : activeTransfers[0]?.speedText || 'Working...'}
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-150"
                style={{
                  width: `${
                    activeTransfers[0]?.totalBytes > 0 ? activeTransfers[0].percent : 45
                  }%`,
                }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
              <span>
                {activeTransfers[0]
                  ? `${formatBytes(activeTransfers[0].loadedBytes)} / ${formatBytes(
                      activeTransfers[0].totalBytes
                    )} (${activeTransfers[0].speedText})`
                  : stepLabel}
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <Clock className="w-3 h-3" /> {getEtaLabel(activeTransfers[0])}
              </span>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-zinc-300 mb-1">
            1. Select Storage Destination
          </label>
          <select
            value={selectedTarget}
            onChange={(e) => setSelectedTarget(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-sm"
          >
            <option value="personal_drive">
              My Admin Google Drive{' '}
              {user?.linked_drive_folder_id ? '(Linked ✓)' : '(Click below to link)'}
            </option>
            {storages
              .filter((s) => s.is_active)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.provider_type.toUpperCase()})
                </option>
              ))}
            <option value="direct_link">
              External Direct Link (MediaFire / JioCloud / Archive / S3)
            </option>
          </select>

          {selectedTarget === 'personal_drive' && !user?.linked_drive_folder_id && (
            <button
              type="button"
              onClick={linkUserGoogleDrive}
              className="mt-2 py-2 px-3 rounded-xl bg-amber-600/20 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <HardDrive className="w-4 h-4" /> Link Admin Google Drive Folder Now
            </button>
          )}
        </div>

        {selectedTarget === 'direct_link' ? (
          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1">
              Direct PDF / EPUB URL
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
              <input
                type="url"
                required
                value={directUrl}
                onChange={(e) => setDirectUrl(e.target.value)}
                placeholder="https://..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-sm"
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1">
              2. Choose PDF or EPUB File
            </label>
            <label className="flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed border-amber-500/40 bg-amber-500/5 hover:bg-amber-500/10 cursor-pointer transition">
              <UploadCloud className="w-7 h-7 text-amber-400 mb-1" />
              <span className="text-xs sm:text-sm font-semibold text-center">
                {selectedFile
                  ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                  : 'Click to select PDF or EPUB'}
              </span>
              <input
                type="file"
                accept=".pdf,.epub,application/pdf,application/epub+zip"
                onChange={handleFilePick}
                className="hidden"
              />
            </label>
            {compressionStats && (
              <p className="mt-1 text-xs text-emerald-400 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> {compressionStats}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Book Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Book title"
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Author</label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Author name"
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-sm"
            />
          </div>

          <CategorySelector
            label="Shelf Category (or + Custom)"
            value={category}
            onChange={setCategory}
            extraCategories={existingCategories}
            inputClassName="px-3.5 py-2 rounded-xl bg-zinc-950 border-zinc-700 text-sm text-zinc-100"
          />

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-sm"
            >
              <option value="pdf">PDF</option>
              <option value="epub">EPUB</option>
            </select>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4 text-amber-400" /> Book Cover Image (Upload or URL)
            </label>
            {effectiveCoverSrc && (
              <button
                type="button"
                onClick={clearCoverImage}
                className="text-[11px] text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3 h-3" /> Clear Cover
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <label className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
              <ImagePlus className="w-4 h-4" />
              <span>{coverFile ? coverFile.name.slice(0, 18) : 'Upload Cover Image'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCoverFilePick}
                className="hidden"
              />
            </label>

            <input
              type="url"
              value={coverUrl}
              onChange={(e) => {
                if (coverFile) setCoverFile(null);
                if (coverLocalPreview) setCoverLocalPreview('');
                setCoverUrl(e.target.value);
              }}
              placeholder="Or paste cover image URL (https://...)"
              className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs sm:text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={uploading}
          className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold shadow cursor-pointer disabled:opacity-50"
        >
          {uploading ? 'Uploading & Publishing...' : 'Upload & Publish Live'}
        </button>
      </form>

      {previewBookObj && (
        <ReaderWorkspace
          book={previewBookObj}
          onClose={() => setPreviewBookObj(null)}
        />
      )}
    </div>
  );
}