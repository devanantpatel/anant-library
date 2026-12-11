import React, { useState, useEffect } from 'react';
import { Languages, X, Loader2, Copy, Check } from 'lucide-react';

const TARGET_LANGUAGES = [
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'en', label: 'English' },
  { code: 'sa', label: 'Sanskrit (संस्कृतम्)' },
  { code: 'mr', label: 'Marathi (मराठी)' },
  { code: 'bn', label: 'Bengali (বাংলা)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
];

export default function TranslateModal({ isOpen, onClose, initialText = '' }) {
  const [sourceText, setSourceText] = useState(initialText);
  const [targetLang, setTargetLang] = useState('hi');
  const [translatedText, setTranslatedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialText) setSourceText(initialText);
  }, [initialText, isOpen]);

  useEffect(() => {
    if (!isOpen || !sourceText.trim()) return;
    let cancelled = false;

    async function runTranslate() {
      setLoading(true);
      try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(
          sourceText.slice(0, 1500)
        )}`;
        const res = await fetch(url);
        const data = await res.json();
        const result = (data[0] || []).map((chunk) => chunk[0]).join('');
        if (!cancelled) setTranslatedText(result);
      } catch {
        if (!cancelled) {
          setTranslatedText('Translation unavailable offline. Please check internet connection.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    const timer = setTimeout(runTranslate, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, sourceText, targetLang]);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-700 text-zinc-100 rounded-2xl w-full max-w-lg p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Languages className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-sm">Instant Page / Passage Translator</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-zinc-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Language Selector */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-400">Translate to:</span>
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-700 text-xs font-semibold focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            {TARGET_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        {/* Source Text Input */}
        <div>
          <label className="text-[11px] text-zinc-400 mb-1 block">
            Selected Passage (or paste/type any text)
          </label>
          <textarea
            rows={3}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Select any text in the book or type here to translate..."
            className="w-full p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Translated Output */}
        <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 min-h-[100px] relative">
          {loading ? (
            <div className="flex items-center gap-2 text-xs text-amber-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Translating...</span>
            </div>
          ) : (
            <p className="text-xs sm:text-sm leading-relaxed text-zinc-100 whitespace-pre-wrap">
              {translatedText || 'Translation will appear here...'}
            </p>
          )}

          {translatedText && !loading && (
            <button
              onClick={handleCopy}
              className="mt-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}