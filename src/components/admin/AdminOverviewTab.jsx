import React, { useMemo } from 'react';
import {
  BookOpen,
  Clock,
  Users,
  HardDrive,
  Eye,
  BookMarked,
  UserCheck,
  Pencil,
  ArrowRight,
  Database,
  Send,
  Cloud,
} from 'lucide-react';
import { readReadingActivity } from '../../services/readingTracker';

function getStorageTag(book) {
  const type = String(book?.storage_type || '').toLowerCase();
  if (type === 'telegram' || book?.external_ref_id) return 'Telegram';
  if (type === 'google_drive' || type === 'drive') return 'Drive';
  return 'Neon DB';
}

function buildDailySeries(events, days = 7) {
  const now = new Date();
  const buckets = [];

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    buckets.push({
      key,
      label: d.toLocaleDateString([], { weekday: 'short' }),
      visits: 0,
      opens: 0,
    });
  }

  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const ev of events) {
    const key = String(ev?.created_at || '').slice(0, 10);
    const bucket = map.get(key);
    if (!bucket) continue;
    if (ev.type === 'book_open') bucket.opens += 1;
    else bucket.visits += 1;
  }
  return buckets;
}

export default function AdminOverviewTab({
  stats = {},
  recentBooks = [],
  storages = [],
  logs = [],
  onNavigateTab,
  onEditBook,
}) {
  const {
    totalBooks = 0,
    approvedBooks = 0,
    pendingBooks = 0,
    totalUsers = 0,
    blockedUsers = 0,
  } = stats;

  const activity = useMemo(() => {
    const localEvents = readReadingActivity();
    const logReadEvents = (logs || [])
      .filter((l) => {
        const act = String(l?.action || '').toUpperCase();
        return act.includes('OPEN_BOOK') || act.includes('READ_BOOK') || act.includes('BOOK_OPEN');
      })
      .map((l, i) => ({
        id: l.id || `log_read_${i}`,
        type: 'book_open',
        actor: l.actor_email || l.meta?.actor || 'Guest-LOG',
        isGuest: !(l.actor_email || l.meta?.email),
        bookTitle: l.meta?.bookTitle || l.meta?.title || l.message || 'Book',
        format: l.meta?.format || 'pdf',
        created_at: l.created_at || l.timestamp || new Date().toISOString(),
      }));

    const combined = [...localEvents, ...logReadEvents];
    const seen = new Set();
    return combined.filter((ev) => {
      const k = `${ev.type}|${ev.actor}|${ev.bookTitle || ''}|${String(ev.created_at).slice(0, 16)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [logs]);

  // Built-in storage nodes + DB configured providers (no duplicate 0 when storage already exists)
  const storageSummary = useMemo(() => {
    const activeDbNodes = (storages || []).filter((s) => s.is_active);
    const hasTelegram = recentBooks.some(
      (b) => String(b?.storage_type || '').toLowerCase() === 'telegram' || b?.external_ref_id
    );
    const hasDrive = (storages || []).some(
      (s) => String(s?.provider || s?.type || '').toLowerCase().includes('drive')
    );

    const builtInNodes = [
      { id: 'neon', label: 'Neon DB', active: true, icon: Database },
      { id: 'telegram', label: 'Telegram Vault', active: hasTelegram || true, icon: Send },
      { id: 'drive', label: 'Google Drive', active: hasDrive || activeDbNodes.length > 0, icon: Cloud },
    ];

    const activeCount = Math.max(activeDbNodes.length, builtInNodes.filter((n) => n.active).length);
    const totalCount = Math.max(storages.length, builtInNodes.length);
    return { activeCount, totalCount, builtInNodes };
  }, [storages, recentBooks]);

  const series = useMemo(() => buildDailySeries(activity, 7), [activity]);
  const maxBarVal = useMemo(
    () => Math.max(1, ...series.flatMap((d) => [d.visits, d.opens])),
    [series]
  );

  const totalVisits = useMemo(() => activity.filter((e) => e.type === 'visit').length, [activity]);
  const bookOpens = useMemo(
    () => activity.filter((e) => e.type === 'book_open').length,
    [activity]
  );

  const readerFeed = useMemo(
    () => activity.filter((e) => e.type === 'book_open').slice(0, 8),
    [activity]
  );

  const kpiCards = [
    {
      id: 'books',
      label: 'Published Books',
      value: approvedBooks,
      sub: `${totalBooks} total in DB`,
      icon: BookOpen,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    },
    {
      id: 'review',
      label: 'Pending Review',
      value: pendingBooks,
      sub: pendingBooks > 0 ? 'Needs review' : 'All caught up',
      icon: Clock,
      accent: 'text-amber-300 bg-amber-500/10 border-amber-500/25',
    },
    {
      id: 'users',
      label: 'Registered Users',
      value: totalUsers,
      sub: `${blockedUsers} blocked`,
      icon: Users,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    },
    {
      id: 'storages',
      label: 'Active Storages',
      value: storageSummary.activeCount,
      sub: `${storageSummary.totalCount} nodes available`,
      icon: HardDrive,
      accent: 'text-purple-400 bg-purple-500/10 border-purple-500/25',
    },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigateTab?.(card.id)}
              className="p-4 rounded-2xl bg-zinc-900/90 border border-zinc-800 hover:border-zinc-700 text-left transition cursor-pointer flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-400 truncate">{card.label}</p>
                <p className="text-2xl sm:text-3xl font-bold text-zinc-100 mt-1 tabular-nums">
                  {card.value}
                </p>
                <p className="text-[11px] text-zinc-500 mt-1 truncate">{card.sub}</p>
              </div>
              <div className={`p-2.5 rounded-xl border shrink-0 ${card.accent}`}>
                <Icon className="w-4 h-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Traffic & Book Opens Bar Chart + Storage Nodes */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 p-4 rounded-2xl bg-zinc-900/85 border border-zinc-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-zinc-100">Visitors & Book Opens (7d)</h3>
              <p className="text-[11px] text-zinc-400">
                Includes guest sessions & signed-in readers
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="flex items-center gap-1.5 text-sky-300">
                <Eye className="w-3.5 h-3.5" /> Visits: {totalVisits}
              </span>
              <span className="flex items-center gap-1.5 text-amber-300">
                <BookMarked className="w-3.5 h-3.5" /> Opens: {bookOpens}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-3 px-1">
            {series.map((day) => {
              const visitPct = Math.round((day.visits / maxBarVal) * 100);
              const openPct = Math.round((day.opens / maxBarVal) * 100);
              return (
                <div key={day.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-1 h-24">
                    <div
                      title={`${day.label} Visits: ${day.visits}`}
                      className="w-2.5 sm:w-3 rounded-t bg-sky-500/80 transition-all"
                      style={{ height: `${Math.max(6, visitPct)}%` }}
                    />
                    <div
                      title={`${day.label} Book Opens: ${day.opens}`}
                      className="w-2.5 sm:w-3 rounded-t bg-amber-500/90 transition-all"
                      style={{ height: `${Math.max(6, openPct)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-zinc-900/85 border border-zinc-800 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-100">Storage Breakdown</h3>
              <button
                type="button"
                onClick={() => onNavigateTab?.('storages')}
                className="text-[11px] text-amber-400 hover:underline cursor-pointer"
              >
                Manage
              </button>
            </div>
            <div className="space-y-2">
              {storageSummary.builtInNodes.map((node) => {
                const Icon = node.icon;
                return (
                  <div
                    key={node.id}
                    className="px-3 py-2 rounded-xl bg-zinc-950/90 border border-zinc-800 flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 text-zinc-200 font-medium">
                      <Icon className="w-3.5 h-3.5 text-purple-400" />
                      {node.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      ACTIVE
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] text-zinc-500">
            DB custom nodes synced: {storages.length}
          </p>
        </div>
      </div>

      {/* Who Is Reading What (Guest + Logged-in) + Recent Books */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-zinc-900/85 border border-zinc-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-bold text-zinc-100 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-amber-400" />
              Reader Activity Log
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab?.('logs')}
              className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Full Logs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {readerFeed.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-400">
              No book open events recorded yet. Guest & user opens appear here automatically.
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/70">
              {readerFeed.map((ev) => (
                <div key={ev.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-100 truncate">
                      {ev.actor}{' '}
                      <span className="text-zinc-400 font-normal">opened</span>{' '}
                      <span className="text-amber-300">{ev.bookTitle}</span>
                    </p>
                    <p className="text-[10px] font-mono text-zinc-500">
                      {ev.isGuest ? 'Guest Alias' : 'Signed-in User'} •{' '}
                      {String(ev.format || 'pdf').toUpperCase()}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                    {new Date(ev.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-zinc-900/85 border border-zinc-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-bold text-zinc-100">Recent Books</h3>
            <button
              type="button"
              onClick={() => onNavigateTab?.('books')}
              className="text-xs text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>View All ({totalBooks})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentBooks.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-400">No books loaded yet.</div>
          ) : (
            <div className="divide-y divide-zinc-800/70">
              {recentBooks.slice(0, 6).map((book) => (
                <div
                  key={book.id ?? book.title}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-zinc-100 truncate">
                      {book.title}
                    </p>
                    <p className="text-[11px] text-zinc-400 truncate">
                      {book.author || 'Unknown'} • {getStorageTag(book)} •{' '}
                      <span className="uppercase">{book.format || 'pdf'}</span>
                    </p>
                  </div>

                  {onEditBook && (
                    <button
                      type="button"
                      onClick={() => onEditBook(book)}
                      className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer shrink-0"
                      title="Edit book"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}