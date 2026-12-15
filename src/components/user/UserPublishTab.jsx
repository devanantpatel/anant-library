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

export default function UserPublishTab({ session, providers, onPublished }) {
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
  const [submitting, setSubmitting] = useState(false);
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

  const effectiveCover = coverLocalPreview || coverUrl.trim();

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

  const handleCoverPick = (e) => {
    const img = e.target.files?.[0];
    if (!img) return;
    if (coverLocalPreview) URL.revokeObjectURL(coverLocalPreview);
    setCoverFile(img);
    setCoverLocalPreview(URL.createObjectURL(img));
  };

  const clearCover = () => {
    if (coverLocalPreview) URL.revokeObjectURL(coverLocalPreview);
    setCoverFile(null);
    setCoverLocalPreview('');
    setCoverUrl('');
  };

  const handleOpenContentPreview = async () => {
    if (!selectedFile && !directUrl.trim()) {
      setStatus({
        type: 'error',
        text: 'Choose a PDF/EPUB file or enter a direct link first to preview its content.',
      });
      return;
    }

    if (selectedFile) {
      setPreviewBookObj({
        id: 'user_live_preview',
        title: title.trim() || selectedFile.name,
        author: author.trim() || user.full_name,
        format,
        fileBlob: selectedFile,
        coverUrl: effectiveCover,
      });
    } else {
      try {
        setStepLabel('Fetching book for preview...');
        const blob = await downloadExternalBookBlob(
          directUrl.trim(),
          title.trim() || 'Book Preview'
        );
        const typedBlob = new Blob([blob], {
          type: format === 'pdf' ? 'application/pdf' : 'application/epub+zip',
        });
        setPreviewBookObj({
          id: 'user_url_preview',
          title: title.trim() || 'Book Preview',
          author: author.trim() || user.full_name,
          format,
          fileBlob: typedBlob,
          coverUrl: effectiveCover,
        });
      } catch (err) {
        setStatus({ type: 'error', text: err.message || 'Unable to preview URL.' });
      } finally {
        setStepLabel('');
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', text: '' });

    try {
      setSubmitting(true);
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
        if (!selectedFile) throw new Error('Please select a PDF or EPUB file first.');
        const opt = await optimizePdfIfNeeded(selectedFile, setStepLabel);
        if (opt.compressed) {
          const savedMb = ((opt.originalBytes - opt.finalBytes) / (1024 * 1024)).toFixed(2);
          setCompressionStats(`Browser compressed: saved ${savedMb} MB`);
        }

        if (selectedTarget === 'personal_drive') {
          uploadResult = await uploadToPersonalGoogleDrive({
            file: opt.file,
            googleToken,
            folderId: user.linked_drive_folder_id,
            onProgress: setStepLabel,
          });
        } else {
          const chosen = providers.find((p) => p.id === selectedTarget);
          if (!chosen) throw new Error('Storage provider unavailable.');
          providerId = chosen.id;

          if (chosen.provider_type === 'cloudinary') {
            uploadResult = await uploadToCloudinary({
              file: opt.file,
              publicConfig: chosen.publicConfig,
              onProgress: setStepLabel,
            });
          } else if (chosen.provider_type === 'supabase') {
            uploadResult = await uploadToSupabaseBucket({
              file: opt.file,
              publicConfig: chosen.publicConfig,
              onProgress: setStepLabel,
            });
          } else {
            throw new Error('Use External Direct Link option for this provider.');
          }
        }
      }

      let finalCoverUrl = coverUrl.trim();
      if (coverFile) {
        if (selectedTarget === 'personal_drive' && googleToken && user.linked_drive_folder_id) {
          setStepLabel('Uploading cover image to Drive...');
          const cov = await uploadToPersonalGoogleDrive({
            file: coverFile,
            googleToken,
            folderId: user.linked_drive_folder_id,
            onProgress: setStepLabel,
          });
          finalCoverUrl = cov.fileUrl;
        } else {
          setStepLabel('Optimizing cover image...');
          finalCoverUrl = await compressCoverImageToDataUrl(coverFile);
        }
      }

      const finalCategory = normalizeCategoryLabel(category);
      setStepLabel('Submitting book to AnantLibrary...');
      const res = await fetch('/api/books-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit-book',
          googleAccessToken: googleToken || undefined,
          userEmail: user.email,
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
      if (!res.ok) throw new Error(data.error || 'Submission failed');

      const createdBook = data.book || {
        id: data.bookId || Date.now(),
        title,
        author: author || user.full_name,
        category: finalCategory,
        format,
        cover_url: finalCoverUrl,
        file_url: uploadResult.fileUrl,
        storage_type: uploadResult.storageType,
        approval_status: 'pending',
        publisher_name: user.full_name,
        submitted_by: user.id,
      };

      setStatus({ type: 'success', text: data.message || 'Book published!' });
      setSelectedFile(null);
      setDirectUrl('');
      setTitle('');
      setAuthor('');
      clearCover();
      onPublished?.(createdBook);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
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
        <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-amber-900/15 dark:border-zinc-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Eye className="w-4 h-4" /> Live Bookshelf Preview
            </span>
            <span className="text-[11px] text-zinc-500">Click book to read</span>
          </div>

          <div className="pt-2 pb-1 flex flex-col items-center">
            <button
              type="button"
              onClick={handleOpenContentPreview}
              className="group relative w-40 aspect-[2/3] rounded-r-2xl rounded-l-md overflow-hidden shadow-xl border border-amber-700/30 bg-gradient-to-br from-amber-800 via-stone-800 to-zinc-900 flex flex-col justify-between text-left transition-transform hover:-translate-y-1.5 cursor-pointer"
            >
              <div className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/50 to-transparent z-10" />
              {effectiveCover ? (
                <img
                  src={effectiveCover}
                  alt={title}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="p-4 flex flex-col justify-between h-full">
                  <span className="self-start px-2 py-0.5 rounded bg-black/40 text-[10px] font-bold uppercase text-amber-300">
                    {format}
                  </span>
                  <div>
                    <p className="font-bold text-sm text-amber-50 line-clamp-3">
                      {title.trim() || 'Your Book Title'}
                    </p>
                    <p className="text-[11px] text-amber-200/75 truncate mt-1">
                      {author.trim() || user.full_name}
                    </p>
                  </div>
                </div>
              )}

              <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition flex items-center justify-center z-20">
                <span className="px-3 py-1.5 rounded-full bg-amber-500 text-zinc-950 text-xs font-bold flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" /> Read Content
                </span>
              </div>
            </button>
            <div className="w-60 h-3 rounded-full bg-gradient-to-b from-amber-700 to-amber-950 shadow -mt-1" />
          </div>

          <div className="p-3 rounded-2xl bg-amber-900/5 dark:bg-zinc-950 text-center space-y-0.5">
            <p className="font-bold text-sm truncate">{title.trim() || 'Untitled Book'}</p>
            <p className="text-xs text-zinc-500 truncate">
              {author.trim() || user.full_name} • {normalizeCategoryLabel(category)}
            </p>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="xl:col-span-7 xl:order-1 bg-white dark:bg-zinc-900 rounded-3xl border border-amber-900/15 dark:border-zinc-800 p-5 sm:p-6 space-y-4 shadow-sm"
      >
        {status.text && (
          <div
            className={`p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
              status.type === 'error'
                ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-300'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {status.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{status.text}</span>
          </div>
        )}

        {(submitting || stepLabel || activeTransfers.length > 0) && (
          <div className="p-3.5 rounded-2xl bg-amber-900/5 dark:bg-zinc-950 border border-amber-500/40 space-y-1.5">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-amber-700 dark:text-amber-400">
                {activeTransfers[0]?.title || stepLabel || 'Working...'}
              </span>
              <span className="font-mono text-amber-800 dark:text-amber-300">
                {activeTransfers[0]?.totalBytes > 0
                  ? `${activeTransfers[0].percent}%`
                  : activeTransfers[0]?.speedText || 'Starting...'}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-amber-600 transition-all"
                style={{ width: `${activeTransfers[0]?.percent || 45}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-zinc-500 font-mono">
              <span>
                {activeTransfers[0]
                  ? `${formatBytes(activeTransfers[0].loadedBytes)} / ${formatBytes(
                      activeTransfers[0].totalBytes
                    )} (${activeTransfers[0].speedText})`
                  : stepLabel}
              </span>
              <span className="flex items-center gap-1 text-amber-700 dark:text-amber-300">
                <Clock className="w-3 h-3" /> {getEtaLabel(activeTransfers[0])}
              </span>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold mb-1">1. Storage Destination</label>
          <select
            value={selectedTarget}
            onChange={(e) => setSelectedTarget(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
          >
            <option value="personal_drive">
              My Personal Google Drive{' '}
              {user.linked_drive_folder_id ? '(Linked ✓)' : '(Link below)'}
            </option>
            {providers
              .filter((p) => ['cloudinary', 'supabase'].includes(p.provider_type))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.provider_type.toUpperCase()})
                </option>
              ))}
            <option value="direct_link">
              External Direct Link (MediaFire / JioCloud / Archive)
            </option>
          </select>

          {selectedTarget === 'personal_drive' && !user.linked_drive_folder_id && (
            <button
              type="button"
              onClick={linkUserGoogleDrive}
              className="mt-2 py-2 px-3 rounded-xl bg-amber-600/15 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <HardDrive className="w-4 h-4" /> Connect &amp; Create Google Drive Folder Now
            </button>
          )}
        </div>

        {selectedTarget === 'direct_link' ? (
          <div>
            <label className="block text-xs font-bold mb-1">Direct Download URL</label>
            <div className="relative">
              <Link2 className="w-4 h-4 opacity-50 absolute left-3 top-3" />
              <input
                type="url"
                required
                value={directUrl}
                onChange={(e) => setDirectUrl(e.target.value)}
                placeholder="https://..."
                className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-bold mb-1">2. Choose PDF or EPUB File</label>
            <label className="flex flex-col items-center justify-center p-5 rounded-2xl border-2 border-dashed border-amber-700/40 bg-amber-900/5 hover:bg-amber-900/10 cursor-pointer transition">
              <UploadCloud className="w-7 h-7 text-amber-700 mb-1" />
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
              <p className="mt-1 text-xs text-emerald-600 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> {compressionStats}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Book Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Author</label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            />
          </div>

          <CategorySelector
            label="Shelf Category (or + Custom)"
            value={category}
            onChange={setCategory}
            inputClassName="px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700"
          />

          <div>
            <label className="block text-xs font-medium mb-1">Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            >
              <option value="pdf">PDF</option>
              <option value="epub">EPUB</option>
            </select>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4 text-amber-700" /> Cover Image (Upload or URL)
            </label>
            {effectiveCover && (
              <button
                type="button"
                onClick={clearCover}
                className="text-[11px] text-red-500 flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3 h-3" /> Clear
              </button>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <label className="px-3.5 py-2 rounded-xl bg-amber-700/15 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
              <ImagePlus className="w-4 h-4" />
              <span>{coverFile ? coverFile.name.slice(0, 15) : 'Upload Cover Image'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCoverPick}
                className="hidden"
              />
            </label>
            <input
              type="url"
              value={coverUrl}
              onChange={(e) => {
                setCoverFile(null);
                setCoverLocalPreview('');
                setCoverUrl(e.target.value);
              }}
              placeholder="Or paste cover image URL..."
              className="flex-1 px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-sm font-bold shadow cursor-pointer disabled:opacity-50"
        >
          {submitting ? 'Uploading & Publishing...' : 'Publish to AnantLibrary'}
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