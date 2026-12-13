import React, { useState, useEffect } from 'react';
import { X, Save, ImagePlus, BookOpen, Eye } from 'lucide-react';
import {
  uploadToPersonalGoogleDrive,
  compressCoverImageToDataUrl,
} from '../../services/multiStorageUploader';
import { downloadExternalBookBlob } from '../../services/externalBooksApi';
import ReaderWorkspace from '../reader/ReaderWorkspace';

const GENRE_OPTIONS = [
  'Community Releases',
  'Computer Science & Tech',
  'Philosophy & Self-Growth',
  'Classic Literature',
  'Science & Mathematics',
  'History & Biography',
  'Hindi & Indian Classics',
];

export default function UserBookEditModal({ book, session, onClose, onSaved }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Community Releases');
  const [coverUrl, setCoverUrl] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [coverFile, setCoverFile] = useState(null);
  const [coverLocalPreview, setCoverLocalPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [previewReaderBook, setPreviewReaderBook] = useState(null);

  useEffect(() => {
    if (!book) return;
    setTitle(book.title || '');
    setAuthor(book.author || '');
    setCategory(book.category || 'Community Releases');
    setCoverUrl(book.cover_url || '');
    setFileUrl(book.file_url || '');
    setCoverFile(null);
    setCoverLocalPreview('');
    setErrMsg('');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrMsg('');
    setSaving(true);
    try {
      let finalCover = coverUrl.trim();
      if (coverFile) {
        if (session.googleToken && session.user?.linked_drive_folder_id) {
          const res = await uploadToPersonalGoogleDrive({
            file: coverFile,
            googleToken: session.googleToken,
            folderId: session.user.linked_drive_folder_id,
          });
          finalCover = res.fileUrl;
        } else {
          finalCover = await compressCoverImageToDataUrl(coverFile);
        }
      }

      const res = await fetch('/api/books-hub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'user-update-book',
          googleAccessToken: session.googleToken || undefined,
          userEmail: session.user?.email,
          bookId: book.id,
          title,
          author,
          category,
          cover_url: finalCover,
          file_url: fileUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update book');
      onSaved?.();
      onClose();
    } catch (err) {
      setErrMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenPreview = async () => {
    const target = fileUrl.trim() || book.file_url;
    if (!target) return;
    setErrMsg('');
    setLoadingPreview(true);
    try {
      const blob = await downloadExternalBookBlob(target, title || book.title);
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
        id: `user_edit_preview_${book.id}`,
        title,
        author,
        format: detectedFormat,
        fileBlob: typedBlob,
        coverUrl: effectiveCover,
      });
    } catch (err) {
      setErrMsg(err.message || 'Unable to load book content.');
    } finally {
      setLoadingPreview(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
        onClick={onClose}
      >
        <form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 rounded-3xl border border-amber-900/20 dark:border-zinc-800 shadow-2xl p-5 sm:p-6 space-y-4 my-auto"
        >
          <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
            <div>
              <h3 className="font-bold text-base">Edit Your Uploaded Book</h3>
              <p className="text-xs text-zinc-500">
                Update book details, upload a cover image, or click the book to preview content
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {errMsg && (
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-300 text-xs">
              {errMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-4 flex flex-col items-center p-4 rounded-2xl bg-amber-900/5 dark:bg-zinc-950 border border-amber-900/15 dark:border-zinc-800">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2 flex items-center gap-1">
                <Eye className="w-3 h-3" /> Live Preview
              </span>
              <button
                type="button"
                disabled={loadingPreview}
                onClick={handleOpenPreview}
                className="group relative w-32 aspect-[2/3] rounded-r-xl rounded-l-sm overflow-hidden shadow-xl border border-amber-700/30 bg-gradient-to-br from-amber-800 to-stone-900 flex flex-col justify-between text-left cursor-pointer disabled:opacity-60"
              >
                {effectiveCover ? (
                  <img
                    src={effectiveCover}
                    alt={title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <div className="p-3 flex flex-col justify-between h-full">
                    <span className="text-[9px] uppercase font-bold text-amber-200">
                      {book.format || 'PDF'}
                    </span>
                    <p className="text-xs font-bold text-white line-clamp-3">{title}</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition flex items-center justify-center p-2">
                  <span className="px-2.5 py-1 rounded-full bg-amber-500 text-zinc-950 text-[10px] font-bold flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> {loadingPreview ? 'Loading...' : 'Read Content'}
                  </span>
                </div>
              </button>
              <div className="w-40 h-2 rounded-full bg-amber-800 -mt-0.5" />
            </div>

            <div className="md:col-span-8 space-y-3">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Author</label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Shelf Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
                  >
                    {GENRE_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Cover Image (Upload File or URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <label className="px-3 py-2 rounded-xl bg-amber-700/15 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                    <ImagePlus className="w-4 h-4" />
                    <span>{coverFile ? coverFile.name.slice(0, 14) : 'Upload Cover'}</span>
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
                    className="flex-1 px-3 py-2 rounded-xl text-xs sm:text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
                  />
                </div>
              </div>

              {book.storage_type === 'direct_link' && (
                <div>
                  <label className="block text-xs font-medium mb-1">Direct File URL</label>
                  <input
                    type="url"
                    value={fileUrl}
                    onChange={(e) => setFileUrl(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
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