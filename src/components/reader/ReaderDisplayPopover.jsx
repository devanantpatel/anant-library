import React from 'react';
import {
  Sun,
  Moon,
  Eye,
  Palette,
  Minus,
  Plus,
  Hand,
  MousePointerClick,
  BookOpen,
  X,
} from 'lucide-react';
import { READER_THEMES, COLOR_THEME_PRESETS } from '../../config/themes';

export default function ReaderDisplayPopover({
  isOpen,
  onClose,
  themeId,
  onSelectTheme,
  colorPresetId,
  onSelectColorPreset,
  brightness,
  setBrightness,
  contrast,
  setContrast,
  fontSize,
  setFontSize,
  navMode, // 'swipe' | 'tap' | 'fold3d'
  setNavMode,
  swipeAxis, // 'horizontal' | 'vertical'
  setSwipeAxis,
  tapAxis, // 'horizontal' | 'vertical'
  setTapAxis,
  bionicEnabled,
  onToggleBionic,
  bookFormat,
  theme,
}) {
  if (!isOpen) return null;

  const THEME_CARDS = [
    { id: 'day', label: 'Day', icon: Sun },
    { id: 'night', label: 'Night', icon: Moon },
    { id: 'eyecare', label: 'EyeCare', icon: Eye },
    { id: 'color', label: 'Color', icon: Palette },
  ];

  return (
    <div
      style={{ backgroundColor: theme.uiBg, color: theme.text, borderColor: theme.border }}
      className="fixed top-14 right-3 sm:right-6 z-50 w-[92vw] max-w-sm rounded-2xl border shadow-2xl p-4 space-y-4 backdrop-blur-md"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-current/10">
        <span className="text-xs font-bold uppercase tracking-wider opacity-80">
          Display, Brightness &amp; Page Controls
        </span>
        <button onClick={onClose} className="p-1 rounded-lg hover:bg-black/10 cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 1. 4 Reading Themes (Day, Night, EyeCare, Color) */}
      <div className="space-y-2">
        <label className="text-[11px] font-bold opacity-75 block">Theme Mode</label>
        <div className="grid grid-cols-4 gap-1.5">
          {THEME_CARDS.map((t) => {
            const Icon = t.icon;
            const active = themeId === t.id;
            const preview = READER_THEMES[t.id];
            return (
              <button
                key={t.id}
                onClick={() => onSelectTheme(t.id)}
                style={{
                  backgroundColor: preview.pageBg,
                  color: preview.text,
                  borderColor: active ? '#F59E0B' : preview.border,
                }}
                className={`py-2 px-1 rounded-xl border-2 flex flex-col items-center gap-1 text-[11px] font-bold transition cursor-pointer ${
                  active ? 'scale-105 shadow-md' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Color Theme Swatches when "Color" is selected */}
        {themeId === 'color' && (
          <div className="flex items-center justify-between gap-2 pt-1">
            {COLOR_THEME_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => onSelectColorPreset(preset.id)}
                style={{ backgroundColor: preset.bg, color: preset.text }}
                className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                  colorPresetId === preset.id ? 'border-amber-500 scale-105' : 'border-black/15'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 2. Brightness & Contrast Sliders */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-semibold">
            <span>Brightness</span>
            <span>{brightness}%</span>
          </div>
          <input
            type="range"
            min={50}
            max={130}
            value={brightness}
            onChange={(e) => setBrightness(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-semibold">
            <span>Contrast</span>
            <span>{contrast}%</span>
          </div>
          <input
            type="range"
            min={70}
            max={140}
            value={contrast}
            onChange={(e) => setContrast(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>
      </div>

      {/* 3. Font Size Increase / Decrease + Bionic Toggle */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2 bg-black/10 px-3 py-1.5 rounded-xl flex-1 justify-between">
          <button
            onClick={() => setFontSize((s) => Math.max(70, s - 10))}
            className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
            title="Decrease Font"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold">Font {fontSize}%</span>
          <button
            onClick={() => setFontSize((s) => Math.min(180, s + 10))}
            className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
            title="Increase Font"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {bookFormat === 'epub' && (
          <button
            onClick={onToggleBionic}
            className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              bionicEnabled ? 'bg-amber-500 text-zinc-950' : 'bg-black/10'
            }`}
          >
            Bionic {bionicEnabled ? 'ON' : 'OFF'}
          </button>
        )}
      </div>

      {/* 4. Exclusive Page Turn Mode (Only the enabled mode works; others stay disabled!) */}
      <div className="space-y-2 pt-1 border-t border-current/10">
        <label className="text-[11px] font-bold opacity-75 block">
          Page Turn Mode (Only Active Mode Works)
        </label>

        <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
          <button
            onClick={() => setNavMode('swipe')}
            className={`py-2 px-2 rounded-xl flex flex-col items-center gap-1 border transition cursor-pointer ${
              navMode === 'swipe'
                ? 'bg-amber-500 text-zinc-950 border-amber-500'
                : 'bg-black/5 border-current/15 opacity-75'
            }`}
          >
            <Hand className="w-4 h-4" />
            <span>Swipe</span>
          </button>

          <button
            onClick={() => setNavMode('tap')}
            className={`py-2 px-2 rounded-xl flex flex-col items-center gap-1 border transition cursor-pointer ${
              navMode === 'tap'
                ? 'bg-amber-500 text-zinc-950 border-amber-500'
                : 'bg-black/5 border-current/15 opacity-75'
            }`}
          >
            <MousePointerClick className="w-4 h-4" />
            <span>Tap Zones</span>
          </button>

          <button
            onClick={() => setNavMode('fold3d')}
            className={`py-2 px-2 rounded-xl flex flex-col items-center gap-1 border transition cursor-pointer ${
              navMode === 'fold3d'
                ? 'bg-amber-500 text-zinc-950 border-amber-500'
                : 'bg-black/5 border-current/15 opacity-75'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>3D Fold</span>
          </button>
        </div>

        {/* Sub-direction options for Swipe or Tap */}
        {navMode === 'swipe' && (
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
            <button
              onClick={() => setSwipeAxis('horizontal')}
              className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                swipeAxis === 'horizontal' ? 'bg-black/20 font-bold' : 'opacity-65'
              }`}
            >
              Left ↔ Right Swipe
            </button>
            <button
              onClick={() => setSwipeAxis('vertical')}
              className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                swipeAxis === 'vertical' ? 'bg-black/20 font-bold' : 'opacity-65'
              }`}
            >
              Top ↕ Bottom Swipe
            </button>
          </div>
        )}

        {navMode === 'tap' && (
          <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
            <button
              onClick={() => setTapAxis('horizontal')}
              className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                tapAxis === 'horizontal' ? 'bg-black/20 font-bold' : 'opacity-65'
              }`}
            >
              Left / Right Tap
            </button>
            <button
              onClick={() => setTapAxis('vertical')}
              className={`py-1.5 rounded-lg font-semibold cursor-pointer ${
                tapAxis === 'vertical' ? 'bg-black/20 font-bold' : 'opacity-65'
              }`}
            >
              Top / Bottom Tap
            </button>
          </div>
        )}
      </div>
    </div>
  );
}