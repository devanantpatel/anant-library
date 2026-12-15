import React, { useState, useEffect } from 'react';
import {
  X,
  ImagePlus,
  Heart,
  Trash2,
  Check,
  BookOpen,
  Link2,
} from 'lucide-react';
import { updateOfflineBook, deleteOfflineBook } from '../../db/offlineDb';
import { compressCoverImageToDataUrl } from '../../services/multiStorageUploader';
import { normalizeCategoryLabel } from '../../config/bookCategories';
import CategorySelector from '../common/CategorySelector';

export default function BookSettingsModal({ book, onClose, onUpdated, shelfTheme }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Other');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverPreview, setCoverPreview] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!book) return;
    setTitle(book.title || '');
    setAuthor(book.author || '');
    setCategory(normalizeCategoryLabel(book.category));
    const existingCover = book.coverUrl || book.cover_url || '';
    setCoverUrl(existingCover);
    setCoverPreview(existingCover);
    setIsFavorite(Boolean(book.isFavorite));
  }, [book]);

  if (!book) return null;

  const handleCoverFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedDataUrl = await compressCoverImageToDataUrl(file, 480);
      setCoverPreview(compressedDataUrl);
      setCoverUrl(compressedDataUrl);
    } catch {
      const reader = new FileReader();
      reader.onload = () => {
        setCoverPreview(reader.result);
        setCoverUrl(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const finalCover = coverPreview || coverUrl.trim();
      const updatedFields = {
        title: title.trim() || book.title,
        author: author.trim() || book.author || 'Unknown Author',
        category: normalizeCategoryLabel(category),
        coverUrl: finalCover,
        isFavorite,
      };
      await updateOfflineBook(book.id, updatedFields);
      await onUpdated?.({ ...book, ...updatedFields });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Remove "${book.title}" from My Books?`)) return;
    await deleteOfflineBook(book.id);
    await onUpdated?.(null, book.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: shelfTheme?.headerBg || '#ffffff',
          color: shelfTheme?.headerText || '#18181b',
          borderColor: shelfTheme?.headerBorder || 'rgba(120, 53, 15, 0.2)',
        }}
        className="w-full max-w-md rounded-3xl border shadow-2xl p-5 sm:p-6 space-y-4 my-auto"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-black/10">
          <div>
            <h3 className="font-bold text-base">Book Settings &amp; Cover</h3>
            <p className="text-[11px] opacity-65">
              Update cover image, title, author, category, or favorite status
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-start gap-4 p-3.5 rounded-2xl bg-black/5 border border-black/10">
          <div className="w-18 h-26 rounded-xl overflow-hidden border border-black/15 bg-gradient-to-br from-amber-800 to-stone-900 flex items-center justify-center shrink-0 shadow-md">
            {coverPreview ? (
              <img
                src={coverPreview}
                alt={title}
                className="w-full h-full object-cover"
              />
            ) : (
              <BookOpen className="w-6 h-6 text-amber-200" />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <label className="w-full py-2 px-3 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition shadow-xs">
              <ImagePlus className="w-4 h-4 shrink-0" />
              <span>Upload Cover Image</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCoverFilePick}
                className="hidden"
              />
            </label>

            <div className="relative">
              <Link2 className="w-3.5 h-3.5 opacity-50 absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="url"
                value={coverUrl.startsWith('data:') ? '' : coverUrl}
                onChange={(e) => {
                  setCoverUrl(e.target.value);
                  setCoverPreview(e.target.value);
                }}
                placeholder="Or paste cover URL..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-xl text-xs bg-white/80 text-zinc-900 border border-black/15 focus:outline-none"
              />
            </div>

            {coverPreview && (
              <button
                type="button"
                onClick={() => {
                  setCoverUrl('');
                  setCoverPreview('');
                }}
                className="text-[11px] text-red-600 font-semibold hover:underline cursor-pointer"
              >
                Remove Cover
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Book Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter book title"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-black/5 border border-black/15 focus:outline-none focus:ring-2 focus:ring-amber-600/30"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Author Name</label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Enter author name"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-black/5 border border-black/15 focus:outline-none focus:ring-2 focus:ring-amber-600/30"
            />
          </div>

          <CategorySelector
            label="Category (Select or Type Custom)"
            value={category}
            onChange={setCategory}
            inputClassName="px-3.5 py-2 rounded-xl text-sm bg-black/5 border-black/15"
          />
        </div>

        <button
          type="button"
          onClick={() => setIsFavorite(!isFavorite)}
          className={`w-full py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
            isFavorite
              ? 'bg-rose-500/15 border-rose-500/40 text-rose-700'
              : 'bg-black/5 border-black/10 hover:bg-black/10'
          }`}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-600 text-rose-600' : ''}`} />
          <span>{isFavorite ? 'Starred in Favorites ✓' : 'Add to Favorites'}</span>
        </button>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/10">
          <button
            type="button"
            onClick={handleDelete}
            className="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete Book
          </button>

          <button
            type="submit"
            disabled={saving}
            style={{
              backgroundColor: shelfTheme?.accentBg || '#b45309',
              color: shelfTheme?.accentText || '#ffffff',
            }}
            className="px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}