import React, { useState, useRef, useEffect } from 'react';
import {
  Highlighter,
  PenTool,
  StickyNote,
  Languages,
  X,
  ChevronDown,
  Loader2,
  Check,
  Plus,
  Pencil,
  RefreshCw,
  GripVertical,
  Eraser,
} from 'lucide-react';

const PRESET_COLORS = [
  { hex: '#FACC15', label: 'Yellow' },
  { hex: '#34D399', label: 'Emerald' },
  { hex: '#38BDF8', label: 'Sky' },
  { hex: '#FB7185', label: 'Rose' },
  { hex: '#A78BFA', label: 'Purple' },
];

const TRANSLATE_LANGS = [
  { code: 'hi', label: 'Hindi' },
  { code: 'en', label: 'English' },
  { code: 'sa', label: 'Sanskrit' },
  { code: 'mr', label: 'Marathi' },
  { code: 'bn', label: 'Bengali' },
  { code: 'ta', label: 'Tamil' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
];

export default function HighlightManager({
  selectedText,
  onSaveHighlight,
  onRemoveMatchingHighlight,
  onClearSelection,
}) {
  const [highlightColor, setHighlightColor] = useState('#FACC15');
  const [textColor, setTextColor] = useState('#E11D48');
  const [openColorMenuFor, setOpenColorMenuFor] = useState(null);

  const [showNoteBox, setShowNoteBox] = useState(false);
  const [noteText, setNoteText] = useState('');

  const [editableText, setEditableText] = useState(selectedText || '');
  const [isEditingSource, setIsEditingSource] = useState(false);
  const [targetLang, setTargetLang] = useState('hi');
  const [inlineTranslation, setInlineTranslation] = useState('');
  const [translating, setTranslating] = useState(false);
  const [showInlineTranslation, setShowInlineTranslation] = useState(false);

  const [position, setPosition] = useState(null);
  const containerRef = useRef(null);
  const dragStateRef = useRef({
    isDragging: false,
    startX: 0,
    startY: 0,
    initialLeft: 0,
    initialTop: 0,
  });

  const holdTimerRef = useRef(null);

  useEffect(() => {
    setEditableText(selectedText || '');
    setIsEditingSource(false);
  }, [selectedText]);

  useEffect(() => {
    const handlePointerMove = (e) => {
      if (!dragStateRef.current.isDragging || !containerRef.current) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;

      const dx = clientX - dragStateRef.current.startX;
      const dy = clientY - dragStateRef.current.startY;

      const rect = containerRef.current.getBoundingClientRect();
      const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
      const maxTop = Math.max(52, window.innerHeight - rect.height - 52);

      const nextLeft = Math.min(maxLeft, Math.max(8, dragStateRef.current.initialLeft + dx));
      const nextTop = Math.min(maxTop, Math.max(52, dragStateRef.current.initialTop + dy));

      setPosition({ left: nextLeft, top: nextTop });
    };

    const handlePointerUp = () => {
      dragStateRef.current.isDragging = false;
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('touchmove', handlePointerMove, { passive: false });
    window.addEventListener('touchend', handlePointerUp);

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
    };
  }, []);

  if (!selectedText) return null;

  const startDrag = (e) => {
    if (!containerRef.current) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const rect = containerRef.current.getBoundingClientRect();

    dragStateRef.current = {
      isDragging: true,
      startX: clientX,
      startY: clientY,
      initialLeft: rect.left,
      initialTop: rect.top,
    };
  };

  const startHold = (mode) => {
    holdTimerRef.current = setTimeout(() => {
      setOpenColorMenuFor(mode);
    }, 380);
  };

  const clearHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const handleApplyHighlight = () => {
    onSaveHighlight(editableText, highlightColor, '', 'highlight');
    onClearSelection();
  };

  const handleApplyTextColor = () => {
    onSaveHighlight(editableText, textColor, '', 'text-color');
    onClearSelection();
  };

  const handleEraseSelection = () => {
    if (onRemoveMatchingHighlight) {
      onRemoveMatchingHighlight(editableText);
    }
    onClearSelection();
  };

  const handleSaveNote = (e) => {
    e.preventDefault();
    onSaveHighlight(editableText, highlightColor, noteText.trim() || 'Saved Note', 'highlight');
    setNoteText('');
    setShowNoteBox(false);
    onClearSelection();
  };

  const handleInlineTranslate = async (langOverride, textOverride) => {
    const langToUse = typeof langOverride === 'string' ? langOverride : targetLang;
    const textToTranslate = (typeof textOverride === 'string' ? textOverride : editableText).trim();
    if (!textToTranslate) return;

    setShowInlineTranslation(true);
    setTranslating(true);
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${langToUse}&dt=t&q=${encodeURIComponent(
        textToTranslate.slice(0, 1200)
      )}`;
      const res = await fetch(url);
      const data = await res.json();
      const translated = (data[0] || []).map((chunk) => chunk[0]).join('');
      setInlineTranslation(translated || 'No translation available.');
    } catch {
      setInlineTranslation('Offline: Internet required for translation.');
    } finally {
      setTranslating(false);
    }
  };

  const wrapperStyle = position
    ? { left: `${position.left}px`, top: `${position.top}px` }
    : { bottom: '54px', left: '50%', transform: 'translateX(-50%)' };

  return (
    <div
      ref={containerRef}
      style={wrapperStyle}
      className="fixed z-50 flex flex-col items-center gap-1.5 max-w-[96vw] select-none"
    >
      {/* 1. TRANSLATION BOX STACKED DIRECTLY ABOVE THE TOOLBAR */}
      {showInlineTranslation && (
        <div className="w-[90vw] max-w-sm bg-zinc-950/90 backdrop-blur-md text-zinc-100 border border-amber-500/40 rounded-2xl p-3 shadow-2xl">
          <div
            onMouseDown={startDrag}
            onTouchStart={startDrag}
            className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-zinc-800 cursor-grab active:cursor-grabbing"
            title="Drag anywhere on screen"
          >
            <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
              <GripVertical className="w-3.5 h-3.5 text-zinc-400" />
              <span>{TRANSLATE_LANGS.find((l) => l.code === targetLang)?.label} Translation</span>
            </div>

            <div className="flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setIsEditingSource(!isEditingSource)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer ${
                  isEditingSource
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
                }`}
                title="Edit wrong/broken selected text"
              >
                <Pencil className="w-2.5 h-2.5" />
                <span>{isEditingSource ? 'Done' : 'Edit'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowInlineTranslation(false)}
                className="p-1 rounded-full bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
                title="Close Translation"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          {isEditingSource && (
            <div className="mb-2 space-y-1.5">
              <textarea
                rows={2}
                autoFocus
                value={editableText}
                onChange={(e) => setEditableText(e.target.value)}
                className="w-full p-2 rounded-xl bg-zinc-900 border border-amber-400/50 text-xs text-white focus:outline-none select-text"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingSource(false);
                    handleInlineTranslate(targetLang, editableText);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 text-zinc-950 text-[11px] font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Re-Translate
                </button>
              </div>
            </div>
          )}

          <div className="max-h-36 overflow-y-auto select-text">
            {translating ? (
              <div className="flex items-center gap-1.5 text-xs text-amber-300 py-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Translating...</span>
              </div>
            ) : (
              <p className="text-xs sm:text-sm font-medium leading-relaxed text-zinc-100">
                {inlineTranslation}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Color Swatch Picker Popover */}
      {openColorMenuFor && (
        <div className="bg-zinc-900/95 backdrop-blur-md border border-zinc-700 rounded-2xl px-3 py-2 shadow-2xl flex items-center gap-2">
          {PRESET_COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              onClick={() => {
                if (openColorMenuFor === 'highlight') {
                  setHighlightColor(c.hex);
                  onSaveHighlight(editableText, c.hex, '', 'highlight');
                } else {
                  setTextColor(c.hex);
                  onSaveHighlight(editableText, c.hex, '', 'text-color');
                }
                setOpenColorMenuFor(null);
                onClearSelection();
              }}
              style={{ backgroundColor: c.hex }}
              className="w-6 h-6 rounded-full border-2 border-zinc-950 hover:scale-110 transition cursor-pointer"
              title={c.label}
            />
          ))}

          <label
            title="Custom Color"
            className="w-6 h-6 rounded-full border border-dashed border-zinc-400 flex items-center justify-center text-zinc-200 hover:border-amber-400 cursor-pointer relative overflow-hidden"
          >
            <Plus className="w-3.5 h-3.5" />
            <input
              type="color"
              value={openColorMenuFor === 'highlight' ? highlightColor : textColor}
              onChange={(e) => {
                const picked = e.target.value;
                if (openColorMenuFor === 'highlight') {
                  setHighlightColor(picked);
                  onSaveHighlight(editableText, picked, '', 'highlight');
                } else {
                  setTextColor(picked);
                  onSaveHighlight(editableText, picked, '', 'text-color');
                }
                setOpenColorMenuFor(null);
                onClearSelection();
              }}
              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
            />
          </label>
        </div>
      )}

      {/* Inline Note Input Box */}
      {showNoteBox && (
        <form
          onSubmit={handleSaveNote}
          className="w-[88vw] max-w-sm bg-zinc-900/95 backdrop-blur-md border border-zinc-700 rounded-2xl p-2 shadow-2xl flex items-center gap-1.5"
        >
          <input
            type="text"
            autoFocus
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Write a note for selected text..."
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-amber-500 select-text"
          />
          <button
            type="submit"
            className="p-1.5 rounded-xl bg-amber-500 text-zinc-950 font-bold cursor-pointer"
            title="Save Note"
          >
            <Check className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* 2. DRAGGABLE SINGLE-ROW ACTION TOOLBAR */}
      <div className="bg-zinc-900/95 backdrop-blur-md text-zinc-100 border border-zinc-700/90 rounded-2xl px-1.5 py-1.5 shadow-2xl flex items-center gap-1">
        {/* Drag Handle */}
        <div
          onMouseDown={startDrag}
          onTouchStart={startDrag}
          className="px-1 py-1.5 text-zinc-400 hover:text-amber-400 cursor-grab active:cursor-grabbing flex items-center justify-center"
          title="Drag toolbar & translation box anywhere"
        >
          <GripVertical className="w-4 h-4" />
        </div>

        {/* Highlighter Pen Tool */}
        <div className="flex items-center rounded-xl bg-zinc-800/90 border border-zinc-700 overflow-hidden">
          <button
            type="button"
            onClick={handleApplyHighlight}
            onMouseDown={() => startHold('highlight')}
            onMouseUp={clearHold}
            onMouseLeave={clearHold}
            onTouchStart={() => startHold('highlight')}
            onTouchEnd={clearHold}
            title="Highlight Text (Hold for Colors)"
            style={{ backgroundColor: highlightColor }}
            className="p-1.5 text-zinc-950 flex items-center justify-center cursor-pointer"
          >
            <Highlighter className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setOpenColorMenuFor(openColorMenuFor === 'highlight' ? null : 'highlight')
            }
            className="px-1 py-1.5 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
            title="Highlight Colors"
          >
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>

        {/* Text Color Pen Tool */}
        <div className="flex items-center rounded-xl bg-zinc-800/90 border border-zinc-700 overflow-hidden">
          <button
            type="button"
            onClick={handleApplyTextColor}
            onMouseDown={() => startHold('text-color')}
            onMouseUp={clearHold}
            onMouseLeave={clearHold}
            onTouchStart={() => startHold('text-color')}
            onTouchEnd={clearHold}
            title="Change Text Color (Hold for Colors)"
            style={{ color: textColor }}
            className="p-1.5 bg-zinc-950 flex items-center justify-center cursor-pointer"
          >
            <PenTool className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setOpenColorMenuFor(openColorMenuFor === 'text-color' ? null : 'text-color')
            }
            className="px-1 py-1.5 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
            title="Text Colors"
          >
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>

        {/* Remove Highlight / Eraser Button */}
        <button
          type="button"
          onClick={handleEraseSelection}
          className="p-1.5 rounded-xl bg-zinc-800/90 border border-zinc-700 text-rose-400 hover:bg-rose-500/20 transition cursor-pointer"
          title="Remove Highlight / Color from Selection"
        >
          <Eraser className="w-4 h-4" />
        </button>

        {/* Add to Notes */}
        <button
          type="button"
          onClick={() => setShowNoteBox(!showNoteBox)}
          className={`p-1.5 rounded-xl border transition cursor-pointer ${
            showNoteBox
              ? 'bg-amber-500 text-zinc-950 border-amber-500'
              : 'bg-zinc-800/90 border-zinc-700 text-zinc-200 hover:bg-zinc-700'
          }`}
          title="Add to Notes"
        >
          <StickyNote className="w-4 h-4" />
        </button>

        {/* Translate Icon + Language Dropdown */}
        <div className="flex items-center rounded-xl bg-zinc-800/90 border border-zinc-700 overflow-hidden">
          <button
            type="button"
            onClick={() => handleInlineTranslate()}
            className="p-1.5 hover:bg-zinc-700 text-amber-400 flex items-center justify-center cursor-pointer"
            title="Translate Selection"
          >
            <Languages className="w-4 h-4" />
          </button>
          <select
            value={targetLang}
            onChange={(e) => {
              const nextLang = e.target.value;
              setTargetLang(nextLang);
              if (showInlineTranslation) handleInlineTranslate(nextLang);
            }}
            aria-label="Translation Language"
            className="bg-transparent text-[11px] font-semibold text-zinc-200 pr-1.5 py-1 focus:outline-none cursor-pointer"
          >
            {TRANSLATE_LANGS.map((l) => (
              <option key={l.code} value={l.code} className="bg-zinc-900 text-zinc-100">
                {l.label}
              </option>
            ))}
          </select>
        </div>

        {/* Close Selection Toolbar */}
        <button
          type="button"
          onClick={() => {
            setShowInlineTranslation(false);
            onClearSelection();
          }}
          className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          title="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}