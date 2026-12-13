import React from 'react';
import { UploadCloud, Clock, BookOpen, HardDrive, ArrowRight } from 'lucide-react';
import AdminStatsBar from './AdminStatsBar';

export default function AdminOverviewTab({ stats, recentBooks, onNavigateTab, onEditBook }) {
  return (
    <div className="space-y-6">
      {/* KPI Counts & Statistics */}
      <AdminStatsBar stats={stats} />

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          onClick={() => onNavigateTab('upload')}
          className="p-4 rounded-2xl bg-gradient-to-br from-amber-600/20 to-orange-600/10 border border-amber-500/30 hover:border-amber-500/60 text-left flex items-center justify-between gap-3 transition cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-amber-300">Upload New Book</p>
            <p className="text-xs text-zinc-400 mt-0.5">
              Publish directly to any Drive or Cloud node
            </p>
          </div>
          <UploadCloud className="w-6 h-6 text-amber-400 shrink-0" />
        </button>

        <button
          onClick={() => onNavigateTab('review')}
          className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-left flex items-center justify-between gap-3 transition cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-zinc-100">
              Review Queue ({stats.pendingBooks})
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Approve or edit user submissions</p>
          </div>
          <Clock className="w-6 h-6 text-sky-400 shrink-0" />
        </button>

        <button
          onClick={() => onNavigateTab('storages')}
          className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-left flex items-center justify-between gap-3 transition cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-zinc-100">
              Manage Storages ({stats.activeStorages})
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">Connect Google Drives, S3 &amp; Clouds</p>
          </div>
          <HardDrive className="w-6 h-6 text-purple-400 shrink-0" />
        </button>
      </div>

      {/* Recent Website Books Snapshot */}
      <div className="p-4 sm:p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400" /> Recent Website Books
          </h3>
          <button
            onClick={() => onNavigateTab('books')}
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
          >
            View All ({stats.totalBooks}) <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-zinc-800/80">
          {recentBooks.slice(0, 5).map((b) => (
            <div key={b.id} className="py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold truncate">{b.title}</p>
                <p className="text-[11px] text-zinc-400 truncate">
                  {b.author} • Uploaded by {b.submitter_name || 'Admin'} ({b.storage_type})
                </p>
              </div>
              <button
                onClick={() => onEditBook(b)}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}