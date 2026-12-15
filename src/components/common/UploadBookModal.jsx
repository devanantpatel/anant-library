import React, { useState } from 'react';
import { X, UploadCloud, FileText, CheckCircle2 } from 'lucide-react';
import { saveBookOffline } from '../../db/offlineDb';
import { normalizeCategoryLabel } from '../../config/bookCategories';
import CategorySelector from './CategorySelector';

export default function UploadBookModal({ isOpen, onClose, onBookAdded }) {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('Other');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    const ext = selected.name.split('.').pop().toLowerCase();
    if (ext !== 'pdf' && ext !== 'epub') {
      setError('Sirf .PDF ya .EPUB files hi supported hain.');
      return;
    }

    setError('');
    setFile(selected);
    const cleanName = selected.name.replace(/\.(pdf|epub)$/i, '').replace(/[-_]/g, ' ');
    setTitle(cleanName);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Pehle koi PDF ya EPUB file select karein.');
      return;
    }

    try {
      setSaving(true);
      const format = file.name.split('.').pop().toLowerCase();
      const finalCategory = normalizeCategoryLabel(category);
      const bookPayload = {
        title: title.trim() || file.name,
        author: author.trim() || 'Local Library',
        category: finalCategory,
        format,
        fileBlob: file,
        source: 'local',
        addedAt: Date.now(),
      };

      const newId = await saveBookOffline(bookPayload);

      setFile(null);
      setTitle('');
      setAuthor('');
      setCategory('Other');
      onBookAdded({ id: newId, ...bookPayload });
      onClose();
    } catch (err) {
      setError('Book save karne mein dikkat aayi: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-md p-6 text-stone-100 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-amber-300 flex items-center gap-2">
            <UploadCloud className="w-5 h-5" />
            Add Book to Offline Shelf
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-stone-700 hover:border-amber-500/70 rounded-xl p-6 cursor-pointer bg-stone-950/60 transition">
            <FileText className="w-9 h-9 text-amber-400 mb-2" />
            <span className="text-sm font-medium text-stone-200 text-center">
              {file ? file.name : 'Tap to choose .PDF or .EPUB file'}
            </span>
            <span className="text-xs text-stone-500 mt-1">
              Saves locally in browser (Works Offline)
            </span>
            <input
              type="file"
              accept=".pdf,.epub,application/pdf,application/epub+zip"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          <div>
            <label className="block text-xs text-stone-400 mb-1">Book Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Atomic Habits"
              className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs text-stone-400 mb-1">Author Name (Optional)</label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="e.g. James Clear"
              className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-sm focus:outline-none focus:border-amber-500"
            />
          </div>

          <CategorySelector
            label="Category (Select or Type Custom)"
            value={category}
            onChange={setCategory}
            inputClassName="bg-stone-950 border-stone-800 text-stone-100 rounded-xl"
          />

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Saving Offline...' : 'Save & Ready to Read'}
          </button>
        </form>
      </div>
    </div>
  );
}