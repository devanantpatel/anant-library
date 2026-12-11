import React from 'react';
import { Zap } from 'lucide-react';

export default function BionicToggle({ enabled, onToggle }) {
  return (
    <button
      onClick={onToggle}
      title="Bionic Reading Mode (Fast Focus)"
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
        enabled
          ? 'bg-amber-500 text-stone-950 border-amber-400 shadow'
          : 'bg-black/10 border-current/20 hover:bg-black/20'
      }`}
    >
      <Zap className="w-3.5 h-3.5" />
      <span>Bionic {enabled ? 'ON' : 'OFF'}</span>
    </button>
  );
}