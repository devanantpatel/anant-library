import React, { useState } from 'react';
import {
  X,
  Image as ImageIcon,
  Heart,
  CloudUpload,
  CloudOff,
  Trash2,
  Check,
} from 'lucide-react';
import { updateBookMetadata, deleteOfflineBook } from '../../db/offlineDb';

export default function BookSettingsModal({ book, onClose, onUpdated }) {
  const [title, setTitle] = useState(book?.title || '');
  const [author, setAuthor] = useState(book?.author || '');
  const [coverPreview, setCoverPreview] = useState(book?.coverUrl || '');
  const [isFavorite, setIsFavorite] = useState(Boolean(book?.isFavorite));
  const [isSubmittedToDb, setIsSubmittedToDb] = useState(Boolean(book?.isSubmittedToDb));
  const [saving, setSaving] = useState(false);

  if (!book) return null;

  const handleCoverUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCoverPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveChanges = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateBookMetadata(book.id, {
      title: title.trim() || book.title,
      author: author.trim() || book.author,
      coverUrl: coverPreview || null,
      isFavorite,
      isSubmittedToDb,
    });
    setSaving(false);
    onUpdated();
    onClose();
  };

  const handleDelete = async () => {
    await deleteOfflineBook(book.id);
    onUpdated();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-2xl w-full max-w-md p-5 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <h3 className="font-bold text-base">Book Settings &amp; Actions</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSaveChanges} className="mt-4 space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-24 rounded-lg bg-zinc-800 border border-zinc-700 overflow-hidden shrink-0 flex items-center justify-center">
              {coverPreview ? (
                <img src={coverPreview} alt="Cover" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-6 h-6 text-zinc-500" />
              )}
            </div>

            <div className="flex-1 space-y-1.5">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold cursor-pointer">
                <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                Change Book Cover
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-zinc-400">
                Upload a custom cover image from your phone or PC
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Book Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Author</label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setIsFavorite(!isFavorite)}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                isFavorite
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-rose-400' : ''}`} />
              {isFavorite ? 'In Favorites' : 'Add to Favorites'}
            </button>

            <button
              type="button"
              onClick={() => setIsSubmittedToDb(!isSubmittedToDb)}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                isSubmittedToDb
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              {isSubmittedToDb ? (
                <>
                  <CloudOff className="w-3.5 h-3.5" />
                  Remove from DB
                </>
              ) : (
                <>
                  <CloudUpload className="w-3.5 h-3.5" />
                  Upload to DB
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-zinc-800">
            <button
              type="button"
              onClick={handleDelete}
              className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Book
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}