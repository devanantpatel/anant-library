import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, X, ShieldAlert } from 'lucide-react';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminOverviewTab from '../components/admin/AdminOverviewTab';
import AdminUploadTab from '../components/admin/AdminUploadTab';
import AdminReviewTab from '../components/admin/AdminReviewTab';
import AdminBooksTab from '../components/admin/AdminBooksTab';
import AdminStoragesTab from '../components/admin/AdminStoragesTab';
import AdminUsersTab from '../components/admin/AdminUsersTab';
import AdminBackupTab from '../components/admin/AdminBackupTab';
import AdminLogsTab from '../components/admin/AdminLogsTab';
import AdminBookEditorModal from '../components/admin/AdminBookEditorModal';
import CenterAlertModal from '../components/common/CenterAlertModal';
import { readClientLogs, clearClientLogs } from '../services/apiLogTracker';
import { normalizeCategoryLabel } from '../config/bookCategories';
import { useBackNavigation } from '../hooks/useBackNavigation';

const BOOKS_PER_PAGE = 12;
const SEARCHABLE_TABS = new Set(['books', 'review', 'users']);

const TAB_META = {
  dashboard: {
    title: 'Admin Dashboard Overview',
    subtitle: 'Fast tab-scoped sync • Instant single-book updates',
  },
  upload: {
    title: 'Upload Book to Library',
    subtitle: 'Publish directly to Google Drive, Cloud nodes, or external links',
  },
  review: {
    title: 'Community Review Queue',
    subtitle: 'Approve, edit, or reject reader-submitted books',
  },
  books: {
    title: 'All Library Books',
    subtitle: 'Manage Neon DB & Telegram vault books',
  },
  storages: {
    title: 'Multi-Storage & Cloud Hub',
    subtitle: 'Fast tab-scoped sync • Instant single-book updates',
  },
  users: {
    title: 'Users Control',
    subtitle: 'Manage roles, blocks, and user submissions',
  },
  backup: {
    title: 'Backup & Restore',
    subtitle: 'Offline JSON snapshots & Google Drive cloud backups',
  },
  logs: {
    title: 'Logs',
    subtitle: 'Website activity, user actions & Telegram/Drive storage logs',
  },
};

export default function AdminDashboardPage({ session, onNavigate, onCatalogUpdated }) {
  const { user, googleToken, logout, linkUserGoogleDrive } = session || {};

  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');

  const [books, setBooks] = useState([]);
  const [booksTotal, setBooksTotal] = useState(0);
  const [booksPage, setBooksPage] = useState(1);

  const [users, setUsers] = useState([]);
  const [storages, setStorages] = useState([]);
  const [logs, setLogs] = useState([]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isLogsLoading, setIsLogsLoading] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [editingBook, setEditingBook] = useState(null);
  const [alertData, setAlertData] = useState(null);

  useBackNavigation(Boolean(editingBook), () => setEditingBook(null), 'admin-book-editor');
  useBackNavigation(Boolean(alertData), () => setAlertData(null), 'admin-alert');
  useBackNavigation(activeTab !== 'dashboard', () => setActiveTab('dashboard'), 'admin-tab');

  const showAlert = useCallback((type, title, message) => {
    setAlertData({ type, title, message });
  }, []);

  const loadBooks = useCallback(async (targetPage = 1, q = '') => {
    setIsSyncing(true);
    try {
      const safeTarget = Math.max(1, Number(targetPage || 1));
      const params = new URLSearchParams({
        action: 'all-books',
        page: String(safeTarget),
        limit: String(BOOKS_PER_PAGE),
      });
      if (q.trim()) params.set('search', q.trim());

      const res = await fetch(`/api/admin-operations?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.books)) setBooks(data.books);
        setBooksTotal(Number(data.total ?? data.books?.length ?? 0));
        setBooksPage(Number(data.page ?? safeTarget));
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    const res = await fetch('/api/admin-core?action=users');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.users)) setUsers(data.users);
    }
  }, []);

  const loadStorages = useCallback(async () => {
    const res = await fetch('/api/admin-operations?action=list-storages');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.providers)) setStorages(data.providers);
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setIsLogsLoading(true);
    try {
      const res = await fetch('/api/admin-operations?action=logs&limit=250');
      const data = res.ok ? await res.json() : { logs: [] };
      const dbLogs = Array.isArray(data?.logs) ? data.logs : [];
      const clientLogs = readClientLogs();
      const seen = new Set(dbLogs.map((l) => `${l.created_at}|${l.action}|${l.path}`));
      const merged = [
        ...dbLogs,
        ...clientLogs.filter((c) => !seen.has(`${c.created_at}|${c.action}|${c.path}`)),
      ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      setLogs(merged);
    } finally {
      setIsLogsLoading(false);
    }
  }, []);

  const syncAll = useCallback(async () => {
    setIsSyncing(true);
    try {
      await Promise.allSettled([
        loadBooks(booksPage, searchQuery),
        loadUsers(),
        loadStorages(),
        loadLogs(),
      ]);
      setLastSyncedAt(Date.now());
    } finally {
      setIsSyncing(false);
    }
  }, [loadBooks, booksPage, searchQuery, loadUsers, loadStorages, loadLogs]);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    syncAll();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    if (activeTab === 'books') {
      loadBooks(1, val);
    }
  };

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    if (!SEARCHABLE_TABS.has(tabId)) {
      setSearchQuery('');
    }
    if (tabId === 'logs') loadLogs();
    if (tabId === 'books') loadBooks(1, '');
  };

  const broadcastCatalogChange = (payload) => {
    onCatalogUpdated?.(payload);
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('anant_library_live_sync');
      bc.postMessage(payload || { refresh: true });
      bc.close();
    }
  };

  const handleUpdateBook = async (payload, successMsg = 'Updated') => {
    const res = await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-book', ...payload }),
    });
    const data = await res.json();
    if (!res.ok) {
      showAlert('error', 'Update Failed', data.error || 'Could not update book.');
      return;
    }
    showAlert('success', 'Success', successMsg);
    setEditingBook(null);
    await loadBooks(booksPage, searchQuery);
    broadcastCatalogChange({ book: data.book || null });
  };

  const handleDeleteBook = async (bookId, title) => {
    const res = await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete-book', bookId }),
    });
    const data = await res.json();
    if (!res.ok) {
      showAlert('error', 'Delete Failed', data.error || 'Could not delete book.');
      return;
    }
    showAlert('success', 'Deleted', `"${title}" removed.`);
    await loadBooks(booksPage, searchQuery);
    broadcastCatalogChange({ book: { id: bookId, _deleted: true } });
  };

  const handleUpdateUser = async (userId, patch, msg) => {
    const res = await fetch('/api/admin-core', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-user', userId, ...patch }),
    });
    if (res.ok) {
      showAlert('success', 'Updated', msg);
      await loadUsers();
    }
  };

  const handleDeleteUser = async (u) => {
    const res = await fetch('/api/admin-core', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete-user', userId: u.id, deleteTheirBooks: false }),
    });
    if (res.ok) {
      showAlert('success', 'Deleted', `User "${u.full_name}" removed.`);
      await loadUsers();
    }
  };

  const handleAddStorage = async (payload) => {
    const res = await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add-storage', ...payload }),
    });
    if (res.ok) {
      showAlert('success', 'Storage Added', 'Storage node saved.');
      await loadStorages();
    }
  };

  const handleToggleStorage = async (providerId, currentActive) => {
    const res = await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle-storage',
        providerId,
        is_active: !currentActive,
      }),
    });
    if (res.ok) await loadStorages();
  };

  const handleDeleteStorage = async (providerId, name) => {
    const res = await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete-storage', providerId }),
    });
    if (res.ok) {
      showAlert('success', 'Removed', `"${name}" deleted.`);
      await loadStorages();
    }
  };

  const handleDownloadOfflineBackup = async () => {
    const res = await fetch('/api/admin-core?action=backup-export');
    if (!res.ok) {
      showAlert('error', 'Export Failed', 'Could not export backup.');
      return;
    }
    const snapshot = await res.json();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AnantLibrary-Backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showAlert('success', 'Backup Downloaded', 'Full JSON backup saved.');
  };

  const handleRestoreOfflineBackup = async (e, mode) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const snapshot = JSON.parse(await file.text());
      const res = await fetch('/api/admin-core', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'backup-restore', snapshot, mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Restore failed');
      showAlert('success', 'Restored', `Restored ${data.restored?.books || 0} books.`);
      await syncAll();
      broadcastCatalogChange({ refresh: true });
    } catch (err) {
      showAlert('error', 'Restore Failed', err.message);
    } finally {
      e.target.value = '';
    }
  };

  const handleUploadOnlineDriveBackup = async () => {
    if (!googleToken) {
      showAlert('error', 'Google Drive Not Linked', 'Please link Google Drive first.');
      return;
    }
    const res = await fetch('/api/admin-core?action=backup-export');
    if (!res.ok) {
      showAlert('error', 'Export Failed', 'Could not export snapshot.');
      return;
    }
    const snapshot = await res.json();
    const fileName = `AnantLibrary-Backup-${Date.now()}.json`;
    const form = new FormData();
    form.append(
      'metadata',
      JSON.stringify({
        name: fileName,
        mimeType: 'application/json',
        ...(user?.linked_drive_folder_id ? { parents: [user.linked_drive_folder_id] } : {}),
      })
    );
    form.append('file', new Blob([JSON.stringify(snapshot)], { type: 'application/json' }));

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${googleToken}` },
        body: form,
      }
    );
    const uploaded = await uploadRes.json();
    if (!uploadRes.ok) {
      showAlert('error', 'Drive Upload Failed', uploaded.error?.message || 'Upload error');
      return;
    }

    await fetch('/api/admin-core', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'backup-log',
        label: fileName,
        storageTarget: 'google_drive',
        externalFileId: uploaded.id || '',
        stats: snapshot.stats || {},
      }),
    });
    showAlert('success', 'Cloud Backup Saved', `Uploaded ${fileName} to Google Drive.`);
  };

  const handleClearLogs = async (rangeOptions = { mode: 'all' }) => {
    clearClientLogs(rangeOptions);
    await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear-logs', ...rangeOptions }),
    }).catch(() => {});
    await loadLogs();
    showAlert(
      'success',
      'Logs Deleted',
      rangeOptions?.mode === 'range'
        ? 'Selected date/time range logs deleted.'
        : 'All audit logs cleared.'
    );
  };

  const existingCategories = useMemo(() => {
    const set = new Set();
    books.forEach((b) => {
      const c = normalizeCategoryLabel(b.category);
      if (c) set.add(c);
    });
    return Array.from(set);
  }, [books]);

  const stats = useMemo(() => {
    const approvedBooks = books.filter((b) => b.approval_status === 'approved' && !b.is_hidden).length;
    const pendingBooks = books.filter((b) => b.approval_status === 'pending').length;
    const blockedUsers = users.filter((u) => u.status === 'blocked').length;
    const activeStorages = storages.filter((s) => s.is_active).length;
    return {
      totalBooks: booksTotal || books.length,
      approvedBooks,
      pendingBooks,
      totalUsers: users.length,
      blockedUsers,
      activeStorages,
    };
  }, [books, booksTotal, users, storages]);

  const pendingBooks = useMemo(
    () => books.filter((b) => b.approval_status === 'pending'),
    [books]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.full_name, u.username, u.email, u.role, u.status]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [users, searchQuery]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-3xl bg-zinc-900 border border-zinc-800 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold">Admin Access Required</h2>
          <p className="text-xs text-zinc-400">
            Sign in with your authorized Admin account to open AnantLibrary Admin Console.
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.('/login')}
            className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-sm font-bold cursor-pointer"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  const meta = TAB_META[activeTab] || TAB_META.dashboard;
  const showSearch = SEARCHABLE_TABS.has(activeTab);
  const lastSyncedLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Ready';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-zinc-950 text-zinc-100 flex flex-col lg:flex-row">
      <AdminSidebar
        user={user}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        counts={{
          pending: stats.pendingBooks,
          totalBooks: stats.totalBooks,
          storages: storages.length,
          users: stats.totalUsers,
          logs: logs.length,
        }}
        isSyncing={isSyncing}
        lastSyncedLabel={lastSyncedLabel}
        onManualSync={syncAll}
        onBackToLibrary={() => onNavigate?.('/')}
        onLogout={async () => {
          await logout?.();
          onNavigate?.('/');
        }}
      />

      <main className="flex-1 min-w-0 lg:h-full lg:overflow-hidden p-4 sm:p-6 lg:p-8 flex flex-col">
        <div className="max-w-7xl mx-auto w-full flex-1 min-h-0 flex flex-col gap-5">
          <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-zinc-800/70">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">{meta.title}</h2>
              <p className="text-xs text-zinc-400 mt-0.5">{meta.subtitle}</p>
            </div>

            {showSearch && (
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder={
                    activeTab === 'users'
                      ? 'Search users, email, role...'
                      : 'Search books, uploaders...'
                  }
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
            {activeTab === 'dashboard' && (
              <AdminOverviewTab
                stats={stats}
                recentBooks={books}
                onNavigateTab={handleSelectTab}
                onEditBook={setEditingBook}
              />
            )}

            {activeTab === 'upload' && (
              <AdminUploadTab
                session={{ user, googleToken, linkUserGoogleDrive }}
                storages={storages}
                existingCategories={existingCategories}
                onUploaded={async (createdBook) => {
                  await loadBooks(1, searchQuery);
                  broadcastCatalogChange({ book: createdBook || null });
                }}
              />
            )}

            {activeTab === 'review' && (
              <AdminReviewTab
                pendingBooks={pendingBooks}
                onEdit={setEditingBook}
                onUpdateBook={handleUpdateBook}
              />
            )}

            {activeTab === 'books' && (
              <AdminBooksTab
                books={books}
                totalCount={booksTotal}
                currentPage={booksPage}
                pageSize={BOOKS_PER_PAGE}
                isSyncing={isSyncing}
                onPageChange={(nextPage) => loadBooks(nextPage, searchQuery)}
                onEdit={setEditingBook}
                onUpdateBook={handleUpdateBook}
                onDeleteBook={handleDeleteBook}
              />
            )}

            {activeTab === 'storages' && (
              <AdminStoragesTab
                storages={storages}
                onAdd={handleAddStorage}
                onToggle={handleToggleStorage}
                onDelete={handleDeleteStorage}
              />
            )}

            {activeTab === 'users' && (
              <AdminUsersTab
                users={filteredUsers}
                onUpdateUser={handleUpdateUser}
                onDeleteUser={handleDeleteUser}
              />
            )}

            {activeTab === 'backup' && (
              <AdminBackupTab
                onDownloadOffline={handleDownloadOfflineBackup}
                onRestoreOffline={handleRestoreOfflineBackup}
                onUploadOnlineDrive={handleUploadOnlineDriveBackup}
              />
            )}

            {activeTab === 'logs' && (
              <AdminLogsTab
                logs={logs}
                isLoading={isLogsLoading}
                onRefresh={loadLogs}
                onClearLogs={handleClearLogs}
              />
            )}
          </div>
        </div>
      </main>

      <AdminBookEditorModal
        book={editingBook}
        session={{ user, googleToken }}
        existingCategories={existingCategories}
        onClose={() => setEditingBook(null)}
        onSave={handleUpdateBook}
      />

      <CenterAlertModal alertData={alertData} onClose={() => setAlertData(null)} />
    </div>
  );
}