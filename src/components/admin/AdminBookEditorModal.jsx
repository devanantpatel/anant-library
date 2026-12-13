import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  Save,
  ImagePlus,
  BookOpen,
  Eye,
} from 'lucide-react';
import {
  uploadToPersonalGoogleDrive,
  compressCoverImageToDataUrl,
} from '../../services/multiStorageUploader';
import { downloadExternalBookBlob } from '../../services/externalBooksApi';
import { subscribeTransfers, formatBytes } from '../../services/transferTracker';
import ReaderWorkspace from '../reader/ReaderWorkspace';

export default function AdminBookEditorModal({ book, session, onClose, onSave }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [adminNotes, setAdminNotes] = useState('');

  const [coverFile, setCoverFile] = useState(null);
  const [coverLocalPreview, setCoverLocalPreview] = useState('');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [activeTransfers, setActiveTransfers] = useState([]);
  const [previewReaderBook, setPreviewReaderBook] = useState(null);

  useEffect(() => {
    return subscribeTransfers(setActiveTransfers);
  }, []);

  useEffect(() => {
    if (!book) return;
    setTitle(book.title || '');
    setAuthor(book.author || '');
    setCategory(book.category || 'Community Releases');
    setCoverUrl(book.cover_url || '');
    setFileUrl(book.file_url || '');
    setAdminNotes(book.admin_notes || '');
    setCoverFile(null);
    setCoverLocalPreview('');
    setPreviewError('');
  }, [book]);

  useEffect(() => {
    return () => {
      if (coverLocalPreview) URL.revokeObjectURL(coverLocalPreview);
    };
  }, [coverLocalPreview]);

  if (!book) return null;

  const effectiveCover = coverLocalPreview || coverUrl.trim();

  const handleCoverPick = (e) => {
    const img = e.target.files?.[0];
    if (!img) return;
    if (coverLocalPreview) URL.revokeObjectURL(coverLocalPreview);
    setCoverFile(img);
    setCoverLocalPreview(URL.createObjectURL(img));
  };

  const resolveFinalCoverUrl = async () => {
    if (!coverFile) return coverUrl.trim();
    setUploadingCover(true);
    try {
      if (session?.googleToken && session?.user?.linked_drive_folder_id) {
        const res = await uploadToPersonalGoogleDrive({
          file: coverFile,
          googleToken: session.googleToken,
          folderId: session.user.linked_drive_folder_id,
        });
        return res.fileUrl;
      }
      return await compressCoverImageToDataUrl(coverFile);
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSaveAction = async (approveLive = false) => {
    const finalCover = await resolveFinalCoverUrl();
    const payload = {
      bookId: book.id,
      title,
      author,
      category,
      cover_url: finalCover,
      file_url: fileUrl,
      admin_notes: adminNotes,
    };
    if (approveLive) {
      payload.approval_status = 'approved';
      payload.is_hidden = false;
    }
    await onSave(
      payload,
      approveLive ? `"${title}" updated & published live!` : 'Book details updated!'
    );
  };

  const handleOpenContentPreview = async () => {
    const targetUrl = fileUrl.trim() || book.file_url;
    if (!targetUrl) return;
    setPreviewError('');
    setLoadingPreview(true);
    try {
      const blob = await downloadExternalBookBlob(targetUrl, title || book.title);
      const head = await blob.slice(0, 32).text();
      const trimmed = head.trimStart();
      if (
        trimmed.toLowerCase().startsWith('<!doctype') ||
        trimmed.toLowerCase().startsWith('<html')
      ) {
        throw new Error('File URL returned an HTML webpage instead of a valid PDF/EPUB.');
      }

      const detectedFormat = trimmed.startsWith('%PDF')
        ? 'pdf'
        : trimmed.startsWith('PK')
          ? 'epub'
          : book.format || 'pdf';

      const typedBlob = new Blob([blob], {
        type: detectedFormat === 'pdf' ? 'application/pdf' : 'application/epub+zip',
      });

      setPreviewReaderBook({
        id: `admin_edit_preview_${book.id}`,
        title: title || book.title,
        author: author || book.author,
        format: detectedFormat,
        fileBlob: typedBlob,
        coverUrl: effectiveCover,
      });
    } catch (err) {
      setPreviewError(err.message || 'Unable to load book file for preview.');
    } finally {
      setLoadingPreview(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
        onClick={onClose}
      >
        <div
          className="w-full max-w-3xl bg-zinc-900 text-zinc-100 rounded-3xl border border-zinc-700/80 shadow-2xl p-5 sm:p-6 space-y-4 my-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
            <div>
              <h3 className="font-bold text-base text-amber-400">Edit Book &amp; Live Preview</h3>
              <p className="text-xs text-zinc-400">
                Modify metadata, upload new cover, or click the book card to read its content
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-zinc-800 text-zinc-400 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {previewError && (
            <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
              {previewError}
            </div>
          )}

          {/* Live Transfer Speed Bar (Cover Upload or Preview Download) */}
          {(uploadingCover || loadingPreview || activeTransfers.length > 0) && (
            <div className="p-3 rounded-xl bg-zinc-950 border border-amber-500/40 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-amber-400 font-semibold">
                  {activeTransfers[0]?.title ||
                    (loadingPreview ? 'Fetching book for reader...' : 'Uploading cover image...')}
                </span>
                <span className="font-mono text-amber-300">
                  {activeTransfers[0]?.speedText || 'Working...'}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all"
                  style={{ width: `${activeTransfers[0]?.percent || 50}%` }}
                />
              </div>
              {activeTransfers[0] && (
                <div className="flex justify-between text-[10px] text-zinc-400 font-mono">
                  <span>
                    {formatBytes(activeTransfers[0].loadedBytes)} /{' '}
                    {formatBytes(activeTransfers[0].totalBytes)}
                  </span>
                  <span>{activeTransfers[0].percent}%</span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Left: Live Bookshelf Preview Card */}
            <div className="md:col-span-4 flex flex-col items-center p-4 rounded-2xl bg-gradient-to-b from-amber-950/30 to-zinc-950 border border-amber-500/20">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 mb-2 flex items-center gap-1">
                <Eye className="w-3 h-3" /> Live Preview (Click to Read)
              </span>

              <button
                type="button"
                disabled={loadingPreview}
                onClick={handleOpenContentPreview}
                className="group relative w-32 aspect-[2/3] rounded-r-xl rounded-l-sm overflow-hidden shadow-xl border border-amber-400/30 bg-gradient-to-br from-amber-800 to-zinc-900 flex flex-col justify-between text-left cursor-pointer disabled:opacity-60"
              >
                {effectiveCover ? (
                  <img
                    src={effectiveCover}
                    alt={title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-3 flex flex-col justify-between h-full">
                    <span className="text-[9px] uppercase font-bold text-amber-300">
                      {book.format || 'PDF'}
                    </span>
                    <p className="text-xs font-bold text-white line-clamp-3">{title}</p>
                  </div>
                )}

                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition flex items-center justify-center p-2">
                  <span className="px-2.5 py-1 rounded-full bg-amber-500 text-zinc-950 text-[10px] font-bold flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> {loadingPreview ? 'Loading...' : 'Open Book'}
                  </span>
                </div>
              </button>

              <div className="w-44 h-2.5 rounded-full bg-gradient-to-b from-amber-700 to-amber-950 -mt-0.5 shadow" />
              <p className="text-xs font-bold text-center mt-2.5 line-clamp-1">{title}</p>
              <p className="text-[11px] text-zinc-400 text-center line-clamp-1">{author}</p>
            </div>

            {/* Right: Editable Metadata & Cover Upload Form */}
            <div className="md:col-span-8 space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Book Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Author</label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Cover Image (Upload New File or Edit URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                    <ImagePlus className="w-4 h-4" />
                    <span>{coverFile ? coverFile.name.slice(0, 14) : 'Upload Image'}</span>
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
                    placeholder="https://..."
                    className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Direct File URL
                </label>
                <input
                  type="url"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Admin Note (Optional)
                </label>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="Feedback for publisher..."
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-700 text-xs sm:text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-800">
            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => handleSaveAction(false)}
              className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Changes
            </button>

            <button
              type="button"
              disabled={uploadingCover}
              onClick={() => handleSaveAction(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Save &amp; Approve Live
            </button>
          </div>
        </div>
      </div>

      {previewReaderBook && (
        <ReaderWorkspace
          book={previewReaderBook}
          onClose={() => setPreviewReaderBook(null)}
        />
      )}
    </>
  );
}