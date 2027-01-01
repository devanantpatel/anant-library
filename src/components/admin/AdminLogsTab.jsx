import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  ScrollText,
  Globe,
  Users,
  HardDrive,
  AlertTriangle,
  Search,
  SlidersHorizontal,
  RefreshCw,
  Download,
  Trash2,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  ChevronUp,
  Send,
  Database,
  Cloud,
  Smartphone,
  X,
  CalendarRange,
  Calendar,
  Clock,
  Check,
} from 'lucide-react';

const CATEGORY_TABS = [
  { id: 'all', label: 'All Logs', icon: ScrollText },
  { id: 'website', label: 'Website', icon: Globe },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'storage', label: 'Storage', icon: HardDrive },
  { id: 'errors', label: 'Errors', icon: AlertTriangle },
];

const STORAGE_SOURCES = [
  { id: 'all', label: 'All Storages' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'google_drive', label: 'Google Drive' },
  { id: 'neon', label: 'Neon DB' },
  { id: 'client', label: 'Client / Offline' },
];

const QUICK_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
  { id: 'custom', label: 'Custom' },
  { id: 'all', label: 'All' },
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const HOURS_12 = ['12', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11'];
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

const UNSEEN_STATE_KEY = 'anant_logs_unseen_state_v2';

const UNSEEN_PALETTE = {
  0: {
    bg: 'rgba(239, 68, 68, 0.14)',
    border: 'rgba(239, 68, 68, 0.45)',
    subBg: 'rgba(239, 68, 68, 0.16)',
    subBorder: 'rgba(239, 68, 68, 0.42)',
    dot: '#f87171',
    label: 'NEW',
  },
  1: {
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.45)',
    subBg: 'rgba(245, 158, 11, 0.15)',
    subBorder: 'rgba(245, 158, 11, 0.42)',
    dot: '#fbbf24',
    label: 'RECENT',
  },
  2: {
    bg: 'rgba(34, 197, 94, 0.13)',
    border: 'rgba(34, 197, 94, 0.42)',
    subBg: 'rgba(34, 197, 94, 0.14)',
    subBorder: 'rgba(34, 197, 94, 0.40)',
    dot: '#4ade80',
    label: 'EARLIER',
  },
};

function isErrorOrWarn(entry) {
  const lvl = String(entry?.level || '').toLowerCase();
  const code = Number(entry?.status_code || 0);
  return lvl === 'error' || lvl === 'warn' || lvl === 'warning' || lvl === 'failed' || code >= 400;
}

function normalizeCategory(entry) {
  const raw = String(entry?.category || '').toLowerCase();
  const action = String(entry?.action || '').toUpperCase();
  const source = String(entry?.source || '').toLowerCase();

  if (
    raw === 'auth' ||
    raw === 'user' ||
    raw === 'users' ||
    source === 'reader_log' ||
    action === 'BOOK_OPEN' ||
    action === 'PAGE_VIEW' ||
    action === 'READ_HEARTBEAT'
  ) {
    return 'users';
  }
  if (
    raw === 'storage' ||
    raw === 'telegram' ||
    raw === 'drive' ||
    source === 'telegram' ||
    source === 'google_drive' ||
    action.startsWith('TELEGRAM_') ||
    action.includes('STORAGE') ||
    action.includes('BACKUP')
  ) {
    return 'storage';
  }
  if (raw === 'error' || raw === 'errors' || isErrorOrWarn(entry)) {
    return 'errors';
  }
  return 'website';
}

function getActorLabel(entry) {
  return entry?.actor_email || entry?.actor_key || entry?.meta?.actor || 'anonymous';
}

function getEntrySignature(entry, fallbackIdx = 0) {
  const ts = String(entry?.created_at || entry?.timestamp || '');
  return [
    entry?.id ?? `idx-${fallbackIdx}`,
    entry?.action ?? '',
    entry?.status_code ?? '',
    entry?.duration_ms ?? '',
    ts,
  ].join('|');
}

function readUnseenState() {
  try {
    const raw = localStorage.getItem(UNSEEN_STATE_KEY);
    if (!raw) return { initialized: false, readSigs: [], unseenOrder: [] };
    const parsed = JSON.parse(raw);
    return {
      initialized: Boolean(parsed?.initialized),
      readSigs: Array.isArray(parsed?.readSigs) ? parsed.readSigs : [],
      unseenOrder: Array.isArray(parsed?.unseenOrder) ? parsed.unseenOrder : [],
    };
  } catch {
    return { initialized: false, readSigs: [], unseenOrder: [] };
  }
}

function writeUnseenState(data) {
  try {
    localStorage.setItem(UNSEEN_STATE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

function getReadableHeadline(entry) {
  const action = String(entry?.action || '').trim().toUpperCase();
  const meta = entry?.meta || entry?.meta_json || {};
  const bookId = meta?.bookId || meta?.refId;

  if (action === 'TELEGRAM_INDEX_UPDATED') {
    return `Telegram index updated (${meta?.totalBooks ?? 0} books, +${meta?.newDocsCount ?? 0} new, -${meta?.prunedCount ?? 0} removed)`;
  }
  if (action === 'TELEGRAM_CATALOG_SYNC') {
    return `Telegram catalog synced (${meta?.totalBooks ?? 0} books verified)`;
  }
  if (action === 'TELEGRAM_BOOK_OVERRIDE') {
    return `Telegram book override saved${bookId ? ` (${bookId})` : ''}`;
  }
  if (action === 'TELEGRAM_CONFIG_MISSING') {
    return 'Telegram sync failed — Bot Token or Channel ID missing';
  }
  if (action === 'UPDATE_BOOK') {
    return `Book metadata updated${bookId ? ` (#${bookId})` : ''}`;
  }
  if (action === 'DELETE_BOOK') {
    return `Book permanently deleted${bookId ? ` (#${bookId})` : ''}`;
  }
  if (action === 'CLEAR_AUDIT_LOGS') {
    return entry?.message || 'Audit logs deleted by admin';
  }
  if (action === 'LOGS' || action === 'GET LOGS') {
    return 'Loaded admin audit logs feed';
  }
  if (action === 'ALL-BOOKS' || action === 'GET ALL-BOOKS') {
    return 'Fetched combined Neon DB & Telegram books list';
  }
  if (action === 'LIST-STORAGES' || action === 'GET LIST-STORAGES') {
    return 'Loaded configured cloud & Drive storage nodes';
  }
  if (entry?.message && !entry.message.includes('->')) {
    return entry.message;
  }
  return entry?.action || entry?.path || 'System Event';
}

function getLevelBadge(entry) {
  const lvl = String(entry?.level || 'info').toLowerCase();
  const code = Number(entry?.status_code || 0);
  if (lvl === 'error' || lvl === 'failed' || code >= 500) {
    return 'bg-red-500/20 text-red-300 border-red-500/30';
  }
  if (lvl === 'warn' || lvl === 'warning' || code >= 400) {
    return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
  }
  return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
}

function getSourceIcon(source = '') {
  const s = String(source).toLowerCase();
  if (s === 'telegram') return <Send className="w-3.5 h-3.5 text-sky-400 shrink-0" />;
  if (s === 'google_drive') return <Cloud className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
  if (s === 'neon') return <Database className="w-3.5 h-3.5 text-purple-400 shrink-0" />;
  if (s === 'reader_log' || s === 'client') {
    return <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
  }
  return <Globe className="w-3.5 h-3.5 text-zinc-400 shrink-0" />;
}

function formatTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return String(ts);
  return d.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatPickerDisplay(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return 'Select date & time';
  return date.toLocaleString([], {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function computePresetRange(presetId) {
  const now = new Date();
  const start = new Date(now);
  const end = new Date(now);

  if (presetId === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (presetId === 'yesterday') {
    start.setDate(now.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    end.setDate(now.getDate() - 1);
    end.setHours(23, 59, 0, 0);
  } else if (presetId === 'week') {
    const day = now.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(now.getDate() - diff);
    start.setHours(0, 0, 0, 0);
  } else if (presetId === 'month') {
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
  } else if (presetId === 'year') {
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
  }

  return { from: start, to: end };
}

function CustomDateTimePopover({ title, valueDate, onDone, onClose }) {
  const initial =
    valueDate instanceof Date && !Number.isNaN(valueDate.getTime()) ? valueDate : new Date();
  const [draft, setDraft] = useState(() => new Date(initial));
  const [viewMonth, setViewMonth] = useState(
    () => new Date(initial.getFullYear(), initial.getMonth(), 1)
  );

  useEffect(() => {
    const d =
      valueDate instanceof Date && !Number.isNaN(valueDate.getTime()) ? valueDate : new Date();
    setDraft(new Date(d));
    setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  }, [valueDate]);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = useMemo(() => {
    const list = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) list.push(d);
    return list;
  }, [firstWeekday, daysInMonth]);

  const hours24 = draft.getHours();
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hour12 = String(hours24 % 12 || 12).padStart(2, '0');
  const minuteStr = String(draft.getMinutes()).padStart(2, '0');

  const setDay = (day) => {
    const next = new Date(draft);
    next.setFullYear(year, month, day);
    setDraft(next);
  };

  const setHour12AndPeriod = (h12Str, nextPeriod) => {
    const h12 = Number(h12Str);
    let h24 = h12 % 12;
    if (nextPeriod === 'PM') h24 += 12;
    const next = new Date(draft);
    next.setHours(h24);
    setDraft(next);
  };

  const setMinute = (minStr) => {
    const next = new Date(draft);
    next.setMinutes(Number(minStr));
    setDraft(next);
  };

  return (
    <div className="rounded-xl bg-zinc-950 border border-amber-500/40 p-2.5 shadow-xl space-y-2">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
          <Clock className="w-3 h-3" />
          <span>{title}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-0.5 rounded hover:bg-zinc-800 text-zinc-400 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-12 gap-2">
        <div className="col-span-7 space-y-1.5">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[11px] font-bold text-zinc-100">
              {viewMonth.toLocaleString([], { month: 'short', year: 'numeric' })}
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setViewMonth(new Date(year, month - 1, 1))}
                className="p-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMonth(new Date(year, month + 1, 1))}
                className="p-0.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] font-bold text-zinc-500">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
            {cells.map((day, i) => {
              if (!day) return <span key={`empty-${i}`} />;
              const isSelected =
                draft.getFullYear() === year &&
                draft.getMonth() === month &&
                draft.getDate() === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setDay(day)}
                  className={`h-6 rounded font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500 text-zinc-950 font-bold'
                      : 'text-zinc-200 hover:bg-zinc-800'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="col-span-5 grid grid-cols-3 gap-1 bg-zinc-900/90 border border-zinc-800 rounded-lg p-1.5 max-h-36 overflow-hidden">
          <div className="overflow-y-auto space-y-0.5">
            {HOURS_12.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHour12AndPeriod(h, period)}
                className={`w-full py-0.5 rounded text-[11px] font-mono cursor-pointer ${
                  hour12 === h ? 'bg-amber-500 text-zinc-950 font-bold' : 'text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                {h}
              </button>
            ))}
          </div>

          <div className="overflow-y-auto space-y-0.5">
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMinute(m)}
                className={`w-full py-0.5 rounded text-[11px] font-mono cursor-pointer ${
                  minuteStr === m ? 'bg-amber-500 text-zinc-950 font-bold' : 'text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            {['AM', 'PM'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setHour12AndPeriod(hour12, p)}
                className={`flex-1 rounded text-[11px] font-bold cursor-pointer ${
                  period === p ? 'bg-amber-500 text-zinc-950' : 'bg-zinc-950 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1.5 border-t border-zinc-800">
        <button
          type="button"
          onClick={() => {
            const now = new Date();
            setDraft(now);
            setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
          }}
          className="px-2 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-[11px] font-semibold text-zinc-300 cursor-pointer"
        >
          Now
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-[11px] font-semibold text-zinc-400 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onDone(new Date(draft))}
            className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3 h-3" />
            <span>Done</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLogsTab({
  logs = [],
  isLoading = false,
  onRefresh,
  onClearLogs,
}) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [storageFilter, setStorageFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const initialUnseen = useMemo(() => readUnseenState(), []);
  const [readSigs, setReadSigs] = useState(() => new Set(initialUnseen.readSigs));
  const [unseenOrder, setUnseenOrder] = useState(() => initialUnseen.unseenOrder);

  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [presetMode, setPresetMode] = useState('today');
  const [fromDate, setFromDate] = useState(() => computePresetRange('today').from);
  const [toDate, setToDate] = useState(() => computePresetRange('today').to);
  const [activePickerField, setActivePickerField] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const logsListRef = useRef(null);
  const [scrollFlags, setScrollFlags] = useState({
    canUp: false,
    canDown: false,
    canLeft: false,
    canRight: false,
  });

  const counts = useMemo(() => {
    const map = { all: logs.length, website: 0, users: 0, storage: 0, errors: 0 };
    for (const entry of logs) {
      const cat = normalizeCategory(entry);
      if (map[cat] !== undefined) map[cat] += 1;
      if (isErrorOrWarn(entry) && cat !== 'errors') map.errors += 1;
    }
    return map;
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      const cat = normalizeCategory(entry);
      const src = String(entry?.source || 'client').toLowerCase();
      const lvl = String(entry?.level || 'info').toLowerCase();

      if (activeCategory === 'errors') {
        if (!isErrorOrWarn(entry) && cat !== 'errors') return false;
      } else if (activeCategory !== 'all' && cat !== activeCategory) {
        return false;
      }

      if (activeCategory === 'storage' && storageFilter !== 'all' && src !== storageFilter) {
        return false;
      }

      if (levelFilter !== 'all' && lvl !== levelFilter) return false;

      if (!q) return true;
      const haystack = [
        entry.action,
        entry.message,
        getReadableHeadline(entry),
        getActorLabel(entry),
        entry.source,
        entry.category,
        entry.level,
        entry.path,
        entry.status_code,
        JSON.stringify(entry.meta || entry.meta_json || {}),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [logs, activeCategory, storageFilter, levelFilter, search]);

  const groupedLogs = useMemo(() => {
    const orderedEntries = filteredLogs
      .map((entry, i) => ({
        ...entry,
        __sig: getEntrySignature(entry, i),
        __ts: new Date(entry?.created_at || entry?.timestamp || 0).getTime() || 0,
      }))
      .sort((a, b) => b.__ts - a.__ts);

    const groups = [];

    for (let i = 0; i < orderedEntries.length; i += 1) {
      const entry = orderedEntries[i];
      const headline = getReadableHeadline(entry);
      const matchKey = [
        normalizeCategory(entry),
        String(entry?.source || 'client').toLowerCase(),
        String(entry?.level || 'info').toLowerCase(),
        String(entry?.method || '').toUpperCase(),
        String(entry?.path || ''),
        String(entry?.action || ''),
        String(entry?.status_code || ''),
        headline,
      ].join('|');

      const prev = groups[groups.length - 1];
      if (prev && prev.matchKey === matchKey) {
        prev.entries.push(entry);
        prev.count = prev.entries.length;
        if (entry.__ts > prev.latestTs) {
          prev.latestTs = entry.__ts;
          prev.latestEntry = entry;
        }
      } else {
        groups.push({
          groupKey: `${matchKey}#run-${i}`,
          matchKey,
          latestEntry: entry,
          headline,
          count: 1,
          latestTs: entry.__ts,
          entries: [entry],
        });
      }
    }

    return groups;
  }, [filteredLogs]);

  useEffect(() => {
    if (logs.length === 0) return;

    const persisted = readUnseenState();
    const allCurrentSigs = logs.map((entry, idx) => getEntrySignature(entry, idx));

    if (!persisted.initialized) {
      const initialData = {
        initialized: true,
        readSigs: allCurrentSigs.slice(-800),
        unseenOrder: [],
      };
      writeUnseenState(initialData);
      setReadSigs(new Set(initialData.readSigs));
      setUnseenOrder([]);
      return;
    }

    const readSet = new Set(persisted.readSigs);
    const newUnseenSigs = allCurrentSigs.filter((sig) => !readSet.has(sig));

    if (newUnseenSigs.length > 0) {
      const mergedOrder = [
        ...newUnseenSigs.filter((s) => !persisted.unseenOrder.includes(s)),
        ...persisted.unseenOrder,
      ].slice(0, 250);

      writeUnseenState({
        initialized: true,
        readSigs: Array.from(readSet).slice(-800),
        unseenOrder: mergedOrder,
      });
      setUnseenOrder(mergedOrder);
    }
  }, [logs]);

  const markSignaturesAsRead = (sigs) => {
    const list = Array.isArray(sigs) ? sigs.filter(Boolean) : [];
    if (list.length === 0) return;

    setReadSigs((prevRead) => {
      const nextRead = new Set(prevRead);
      list.forEach((s) => nextRead.add(s));
      const trimmedRead = Array.from(nextRead).slice(-800);

      setUnseenOrder((prevOrder) => {
        const nextOrder = prevOrder.filter((s) => !nextRead.has(s));
        writeUnseenState({
          initialized: true,
          readSigs: trimmedRead,
          unseenOrder: nextOrder,
        });
        return nextOrder;
      });

      return new Set(trimmedRead);
    });
  };

  const getUnseenRank = (sigs) => {
    const arr = Array.isArray(sigs) ? sigs : [sigs];
    let bestRank = -1;
    for (const sig of arr) {
      if (!sig || readSigs.has(sig)) continue;
      const idx = unseenOrder.indexOf(sig);
      const rank = idx >= 0 ? Math.min(2, idx) : 0;
      if (bestRank === -1 || rank < bestRank) {
        bestRank = rank;
      }
    }
    return bestRank;
  };

  const syncScrollArrows = () => {
    const el = logsListRef.current;
    if (!el) return;
    setScrollFlags({
      canUp: el.scrollTop > 4,
      canDown: el.scrollTop + el.clientHeight < el.scrollHeight - 4,
      canLeft: el.scrollLeft > 4,
      canRight: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  };

  useEffect(() => {
    syncScrollArrows();
    window.addEventListener('resize', syncScrollArrows);
    return () => window.removeEventListener('resize', syncScrollArrows);
  }, [groupedLogs.length, expandedId]);

  const scrollLogs = (dx, dy) => {
    const el = logsListRef.current;
    if (!el) return;
    el.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filteredLogs, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anantlibrary-logs-${activeCategory}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openClearDialog = () => {
    const range = computePresetRange('today');
    setPresetMode('today');
    setFromDate(range.from);
    setToDate(range.to);
    setActivePickerField(null);
    setClearModalOpen(true);
  };

  const handleSelectPreset = (presetId) => {
    setPresetMode(presetId);
    setActivePickerField(null);
    if (presetId !== 'custom' && presetId !== 'all') {
      const range = computePresetRange(presetId);
      setFromDate(range.from);
      setToDate(range.to);
    }
  };

  const confirmDeleteLogs = async () => {
    if (!onClearLogs) return;
    setIsDeleting(true);
    try {
      if (presetMode === 'all') {
        await onClearLogs({ mode: 'all', category: activeCategory });
      } else {
        await onClearLogs({
          mode: 'range',
          preset: presetMode,
          category: activeCategory,
          from: fromDate ? fromDate.toISOString() : null,
          to: toDate ? toDate.toISOString() : null,
        });
      }
      setClearModalOpen(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const hasActiveFilters =
    levelFilter !== 'all' || (activeCategory === 'storage' && storageFilter !== 'all');

  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      <div className="shrink-0 flex items-center gap-1.5 overflow-x-auto flex-nowrap pb-1">
        {CATEGORY_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveCategory(tab.id);
                if (tab.id !== 'storage') setStorageFilter('all');
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border shrink-0 transition cursor-pointer ${
                active
                  ? 'bg-amber-600 text-white border-amber-500 shadow'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  active ? 'bg-black/25 text-white' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {counts[tab.id] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <div className="shrink-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto flex-nowrap">
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-amber-400' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export JSON</span>
          </button>

          {onClearLogs && (
            <button
              type="button"
              onClick={openClearDialog}
              className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="hidden sm:inline text-[11px] font-mono text-zinc-400 mr-1">
            {groupedLogs.length} runs • {filteredLogs.length}/{logs.length}
          </span>

          <button
            type="button"
            onClick={() => setShowSearchBar((v) => !v)}
            title="Search logs"
            className={`p-2 rounded-xl border transition cursor-pointer ${
              showSearchBar || search
                ? 'bg-amber-600/20 border-amber-500/50 text-amber-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowFilterBar((v) => !v)}
            title="Filter logs"
            className={`p-2 rounded-xl border transition cursor-pointer ${
              showFilterBar || hasActiveFilters
                ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showSearchBar && (
        <div className="shrink-0 relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
          <input
            type="text"
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, guest, action, book, Telegram sync, Drive or error..."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {showFilterBar && (
        <div className="shrink-0 p-3 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
          {activeCategory === 'storage' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {STORAGE_SOURCES.map((src) => (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setStorageFilter(src.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    storageFilter === src.id
                      ? 'bg-sky-500/25 text-sky-300 border border-sky-500/40'
                      : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs text-zinc-400">Filter by log severity level:</span>
          )}

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200"
          >
            <option value="all">ALL LEVELS</option>
            <option value="info">INFO</option>
            <option value="warn">WARN</option>
            <option value="error">ERROR</option>
          </select>
        </div>
      )}

      {groupedLogs.length === 0 ? (
        <div className="flex-1 min-h-[240px] p-10 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex items-center justify-center text-center text-xs text-zinc-400">
          {isLoading ? 'Loading activity & storage logs...' : 'No log entries match the selected filter.'}
        </div>
      ) : (
        <div className="relative flex-1 min-h-0">
          {scrollFlags.canLeft && (
            <button
              type="button"
              onClick={() => scrollLogs(-240, 0)}
              aria-label="Scroll logs left"
              title="Scroll Left"
              className="hidden sm:flex items-center justify-center w-8 h-8 rounded-full bg-zinc-900/95 hover:bg-amber-600 text-zinc-200 hover:text-white border border-zinc-700 shadow-lg absolute left-2 top-1/2 -translate-y-1/2 z-10 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          {scrollFlags.canRight && (
            <button
              type="button"
              onClick={() => scrollLogs(240, 0)}
              aria-label="Scroll logs right"
              title="Scroll Right"
              className="hidden sm:flex items-center justify-center w-8 h-8 rounded-full bg-zinc-900/95 hover:bg-amber-600 text-zinc-200 hover:text-white border border-zinc-700 shadow-lg absolute right-4 top-1/2 -translate-y-1/2 z-10 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          {(scrollFlags.canUp || scrollFlags.canDown) && (
            <div className="flex flex-col gap-1 absolute right-4 bottom-3 z-10">
              {scrollFlags.canUp && (
                <button
                  type="button"
                  onClick={() => scrollLogs(0, -320)}
                  aria-label="Scroll logs up"
                  title="Scroll Up"
                  className="w-8 h-8 rounded-full bg-zinc-900/95 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
              )}
              {scrollFlags.canDown && (
                <button
                  type="button"
                  onClick={() => scrollLogs(0, 320)}
                  aria-label="Scroll logs down"
                  title="Scroll Down"
                  className="w-8 h-8 rounded-full bg-zinc-900/95 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 shadow-lg flex items-center justify-center cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          <div
            ref={logsListRef}
            onScroll={syncScrollArrows}
            className="h-full overflow-auto space-y-2 pr-1"
          >
            {groupedLogs.map((group, idx) => {
              const entry = group.latestEntry;
              const rowKey = group.groupKey || `${entry.id ?? idx}`;
              const isOpen = expandedId === rowKey;
              const details = entry.meta || entry.meta_json || entry.diff || null;

              const groupSigs = group.entries.map((e) => e.__sig);
              const unseenCount = groupSigs.filter((s) => !readSigs.has(s)).length;
              const tileRank = getUnseenRank(groupSigs);
              const tilePalette = tileRank >= 0 ? UNSEEN_PALETTE[tileRank] : null;
              const actorLabel = getActorLabel(entry);

              const backendLine = [
                entry.method,
                entry.path,
                entry.status_code ? `HTTP ${entry.status_code}` : '',
                entry.action ? `action=${entry.action}` : '',
              ]
                .filter(Boolean)
                .join(' • ');

              return (
                <div
                  key={rowKey}
                  style={
                    tilePalette
                      ? {
                          backgroundColor: tilePalette.bg,
                          borderColor: tilePalette.border,
                        }
                      : undefined
                  }
                  className="rounded-2xl bg-zinc-900 border border-zinc-800/90 overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const nextOpen = !isOpen;
                      setExpandedId(nextOpen ? rowKey : null);
                      if (nextOpen) {
                        markSignaturesAsRead(groupSigs);
                      }
                    }}
                    className="w-full p-3.5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-white/[0.03] transition cursor-pointer"
                  >
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5 sm:mt-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5 sm:mt-0" />
                      )}
                      {getSourceIcon(entry.source)}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {tilePalette && (
                            <span
                              style={{ backgroundColor: tilePalette.dot }}
                              className="w-2 h-2 rounded-full shrink-0"
                            />
                          )}
                          <span className="text-xs sm:text-sm font-bold text-zinc-100">
                            {group.headline}
                          </span>
                          {group.count >= 2 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-200 text-[10px] font-mono font-bold">
                              ×{group.count}
                            </span>
                          )}
                          {unseenCount > 0 && tilePalette && (
                            <span
                              style={{ borderColor: tilePalette.border }}
                              className="px-1.5 py-0.5 rounded-full border bg-black/25 text-[10px] font-mono text-zinc-100"
                            >
                              {tilePalette.label} • {unseenCount}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${getLevelBadge(
                              entry
                            )}`}
                          >
                            {entry.level || entry.status_code || 'info'}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 text-[10px] uppercase">
                            {entry.source || 'client'}
                          </span>
                        </div>

                        <p className="text-[11px] font-mono text-zinc-400 truncate mt-0.5">
                          {backendLine || entry.message || ''}
                          {actorLabel !== 'anonymous' ? ` • Actor: ${actorLabel}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center sm:flex-col sm:items-end justify-between gap-1 pl-6 sm:pl-0 text-[11px] font-mono text-zinc-400 shrink-0">
                      <span>{formatTime(entry.created_at || entry.timestamp)}</span>
                      {entry.duration_ms !== undefined && entry.duration_ms !== null && (
                        <span className="text-amber-400/90">{entry.duration_ms} ms</span>
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 py-3 bg-zinc-950/90 border-t border-zinc-800 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-zinc-300">
                        <div>
                          <span className="text-zinc-500">Category: </span>
                          <span className="font-mono">{normalizeCategory(entry)}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500">Actor: </span>
                          <span className="font-mono">{actorLabel}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500">Backend: </span>
                          <span className="font-mono break-all">
                            {entry.method || ''} {entry.path || '—'}
                          </span>
                        </div>
                      </div>

                      {group.count >= 2 && (
                        <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                          {group.entries.map((item, i) => {
                            const subRank = getUnseenRank(item.__sig);
                            const subPalette = subRank >= 0 ? UNSEEN_PALETTE[subRank] : null;
                            return (
                              <button
                                key={item.__sig || `${item.created_at}-${i}`}
                                type="button"
                                onClick={() => markSignaturesAsRead([item.__sig])}
                                style={
                                  subPalette
                                    ? {
                                        backgroundColor: subPalette.subBg,
                                        borderColor: subPalette.subBorder,
                                      }
                                    : undefined
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900/90 border border-zinc-800/80 flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-300 text-left transition cursor-pointer"
                              >
                                <span className="truncate flex items-center gap-1.5">
                                  {subPalette && (
                                    <span
                                      style={{ backgroundColor: subPalette.dot }}
                                      className="w-1.5 h-1.5 rounded-full shrink-0"
                                    />
                                  )}
                                  <span>{item.message || group.headline}</span>
                                </span>
                                <span className="text-zinc-400 shrink-0">
                                  {formatTime(item.created_at || item.timestamp)}
                                  {item.duration_ms != null ? ` • ${item.duration_ms}ms` : ''}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <pre className="p-3 rounded-xl bg-black/60 border border-zinc-800 text-[11px] font-mono text-emerald-300 overflow-x-auto max-h-64">
                        {JSON.stringify(details ?? entry, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {clearModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
          onClick={() => setClearModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl bg-zinc-900 border border-zinc-700 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs sm:text-sm">
                <CalendarRange className="w-4 h-4" />
                <span>Delete Logs ({activeCategory.toUpperCase()})</span>
              </div>
              <button
                type="button"
                onClick={() => setClearModalOpen(false)}
                className="p-1 rounded-lg hover:bg-zinc-800 text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto flex-nowrap pb-0.5 text-[11px]">
              {QUICK_PRESETS.map((preset) => {
                const active = presetMode === preset.id;
                const isAll = preset.id === 'all';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`px-2 py-1 rounded-lg font-bold border shrink-0 cursor-pointer ${
                      active
                        ? isAll
                          ? 'bg-red-500/25 border-red-500 text-red-200'
                          : 'bg-amber-600/25 border-amber-500 text-amber-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {presetMode !== 'all' ? (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActivePickerField(activePickerField === 'from' ? null : 'from')}
                    className={`p-2 rounded-xl border text-left flex items-center justify-between gap-1.5 cursor-pointer ${
                      activePickerField === 'from'
                        ? 'bg-zinc-950 border-amber-500 text-amber-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[9px] uppercase text-zinc-500 font-bold">From</p>
                      <p className="text-[11px] font-mono truncate">{formatPickerDisplay(fromDate)}</p>
                    </div>
                    <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePickerField(activePickerField === 'to' ? null : 'to')}
                    className={`p-2 rounded-xl border text-left flex items-center justify-between gap-1.5 cursor-pointer ${
                      activePickerField === 'to'
                        ? 'bg-zinc-950 border-amber-500 text-amber-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[9px] uppercase text-zinc-500 font-bold">To</p>
                      <p className="text-[11px] font-mono truncate">{formatPickerDisplay(toDate)}</p>
                    </div>
                    <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  </button>
                </div>

                {activePickerField === 'from' && (
                  <CustomDateTimePopover
                    title="From Date & Time"
                    valueDate={fromDate}
                    onDone={(picked) => {
                      setPresetMode('custom');
                      setFromDate(picked);
                      setActivePickerField(null);
                    }}
                    onClose={() => setActivePickerField(null)}
                  />
                )}

                {activePickerField === 'to' && (
                  <CustomDateTimePopover
                    title="To Date & Time"
                    valueDate={toDate}
                    onDone={(picked) => {
                      setPresetMode('custom');
                      setToDate(picked);
                      setActivePickerField(null);
                    }}
                    onClose={() => setActivePickerField(null)}
                  />
                )}
              </div>
            ) : (
              <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/25 rounded-xl p-2.5">
                This will permanently delete all stored audit logs in the selected scope.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setClearModalOpen(false)}
                className="px-3.5 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteLogs}
                className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Delete Logs'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}