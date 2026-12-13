import React from 'react';
import { BookOpen, Clock, Users, HardDrive } from 'lucide-react';

export default function AdminStatsBar({ stats }) {
  const cards = [
    {
      label: 'Published Books',
      value: stats.approvedBooks,
      sub: `${stats.totalBooks} total in DB`,
      icon: BookOpen,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/25',
    },
    {
      label: 'Pending Review',
      value: stats.pendingBooks,
      sub: stats.pendingBooks > 0 ? 'Needs approval' : 'All caught up',
      icon: Clock,
      accent: 'text-amber-400 bg-amber-500/15 border-amber-500/25',
    },
    {
      label: 'Registered Users',
      value: stats.totalUsers,
      sub: `${stats.blockedUsers} blocked`,
      icon: Users,
      accent: 'text-sky-400 bg-sky-500/15 border-sky-500/25',
    },
    {
      label: 'Active Storages',
      value: stats.activeStorages,
      sub: 'Cloud & Drive nodes',
      icon: HardDrive,
      accent: 'text-purple-400 bg-purple-500/15 border-purple-500/25',
    },
  ];

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className="p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800/90 flex items-center justify-between gap-3 shadow-sm"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-zinc-400 truncate">{c.label}</p>
              <p className="text-xl sm:text-2xl font-bold mt-0.5">{c.value}</p>
              <p className="text-[10px] text-zinc-500 mt-0.5 truncate">{c.sub}</p>
            </div>
            <div className={`p-2.5 rounded-xl border shrink-0 ${c.accent}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        );
      })}
    </div>
  );
}