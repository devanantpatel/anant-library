import React from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function CenterAlertModal({ alertData, onClose }) {
  if (!alertData) return null;

  const isError = alertData.type === 'error';

  return (
    <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-700 text-zinc-100 rounded-2xl w-full max-w-sm p-5 shadow-2xl text-center animate-in fade-in zoom-in-95 duration-150">
        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className={`w-12 h-12 mx-auto mb-3 rounded-2xl flex items-center justify-center ${
            isError ? 'bg-rose-500/15 text-rose-400' : 'bg-emerald-500/15 text-emerald-400'
          }`}
        >
          {isError ? (
            <AlertCircle className="w-6 h-6" />
          ) : (
            <CheckCircle2 className="w-6 h-6" />
          )}
        </div>

        <h3 className="font-bold text-base text-white">
          {alertData.title || (isError ? 'Notice' : 'Success')}
        </h3>
        <p className="text-xs text-zinc-300 mt-2 leading-relaxed">{alertData.message}</p>

        <button
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-bold transition cursor-pointer"
        >
          OK, Got it
        </button>
      </div>
    </div>
  );
}