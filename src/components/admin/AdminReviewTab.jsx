import React from 'react';
import { Edit3, CheckCircle2, XCircle, BookOpen, User, HardDrive } from 'lucide-react';

export default function AdminReviewTab({ pendingBooks, onEdit, onUpdateBook }) {
  if (pendingBooks.length === 0) {
    return (
      <div className="p-10 text-center text-xs text-zinc-400 bg-zinc-900/50 rounded-2xl border border-zinc-800">
        No pending community submissions right now.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {pendingBooks.map((b) => (
        <div
          key={b.id}
          className="p-3.5 sm:p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-3.5"
        >
          {/* Left: Cover + Book & Author */}
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="w-12 h-16 sm:w-14 sm:h-18 rounded-xl overflow-hidden bg-gradient-to-br from-amber-800/40 to-zinc-800 border border-zinc-700/80 flex items-center justify-center shrink-0">
              {b.cover_url ? (
                <img
                  src={b.cover_url}
                  alt={b.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <BookOpen className="w-5 h-5 text-amber-400/80" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="font-bold text-sm sm:text-base text-zinc-100 truncate">{b.title}</h4>
              <p className="text-xs text-zinc-400 truncate mt-0.5">
                By <span className="text-zinc-200 font-medium">{b.author}</span> • {b.category}
              </p>
              <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300">
                Pending Review • {b.format?.toUpperCase()}
              </span>
            </div>
          </div>

          {/* Right: Uploader & Storage + Approve/Edit/Reject */}
          <div className="flex items-center justify-between md:justify-end gap-4 pt-2.5 md:pt-0 border-t md:border-t-0 border-zinc-800/80 shrink-0">
            <div className="text-left md:text-right min-w-0">
              <div className="flex items-center md:justify-end gap-1.5 text-xs text-zinc-300 font-medium truncate">
                <User className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span className="truncate max-w-36">{b.submitter_name || b.submitter_email}</span>
              </div>
              <div className="flex items-center md:justify-end gap-1.5 text-[11px] text-amber-400 mt-0.5">
                <HardDrive className="w-3 h-3 shrink-0" />
                <span className="uppercase font-semibold">{b.storage_type}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => onEdit(b)}
                className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold cursor-pointer"
                title="Edit Before Approving"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() =>
                  onUpdateBook(
                    { bookId: b.id, approval_status: 'approved', is_hidden: false },
                    `"${b.title}" approved & published live!`
                  )
                }
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
              </button>
              <button
                onClick={() =>
                  onUpdateBook(
                    { bookId: b.id, approval_status: 'rejected' },
                    `"${b.title}" rejected.`
                  )
                }
                className="p-2 rounded-xl bg-red-600/20 hover:bg-red-600/40 text-red-400 cursor-pointer"
                title="Reject"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}