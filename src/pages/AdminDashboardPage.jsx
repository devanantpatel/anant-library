import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Lock, Search, ShieldCheck, ArrowLeft, LogOut } from 'lucide-react';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminOverviewTab from '../components/admin/AdminOverviewTab';
import AdminUploadTab from '../components/admin/AdminUploadTab';
import AdminBookEditorModal from '../components/admin/AdminBookEditorModal';
import AdminReviewTab from '../components/admin/AdminReviewTab';
import AdminBooksTab from '../components/admin/AdminBooksTab';
import AdminStoragesTab from '../components/admin/AdminStoragesTab';
import AdminUsersTab from '../components/admin/AdminUsersTab';
import AdminBackupTab from '../components/admin/AdminBackupTab';

export default function AdminDashboardPage({ session, onNavigate, onCatalogUpdated }) {
  const { user, googleToken, signInWithGoogle, logout } = session;

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchTerm, setSearchTerm] = useState('');
  const [books, setBooks] = useState([]);
  const [storages, setStorages] = useState([]);
  const [users, setUsers] = useState([]);
  const [editingBook, setEditingBook] = useState(null);

  const [isSyncing, setIsSyncing] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const loadedFlagsRef = useRef({ books: false, storages: false, users: false });
  const inFlightRef = useRef(false);

  const notify = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type, text: '' }), 4000);
  };

  useEffect(() => {
    fetch('/api/admin-core?action=session')
      .then((r) => {
        if (r.ok) setIsUnlocked(true);
      })
      .catch(() => {});
  }, []);

  const syncScopedData = useCallback(
    async ({ silent = false, forceAll = false } = {}) => {
      if (!isUnlocked || inFlightRef.current) return;
      inFlightRef.current = true;
      if (!silent) setIsSyncing(true);

      try {
        const needBooks =
          forceAll ||
          !loadedFlagsRef.current.books ||
          ['dashboard', 'review', 'books'].includes(activeTab);
        const needStorages =
          forceAll ||
          !loadedFlagsRef.current.storages ||
          ['dashboard', 'upload', 'storages'].includes(activeTab);
        const needUsers =
          forceAll || !loadedFlagsRef.current.users || ['dashboard', 'users'].includes(activeTab);

        const tasks = [];

        if (needBooks) {
          tasks.push(
            fetch('/api/admin-operations?action=all-books')
              .then((r) => r.json())
              .then((d) => {
                if (Array.isArray(d.books)) {
                  setBooks(d.books);
                  loadedFlagsRef.current.books = true;
                }
              })
          );
        }

        if (needStorages) {
          tasks.push(
            fetch('/api/admin-operations?action=list-storages')
              .then((r) => r.json())
              .then((d) => {
                if (Array.isArray(d.providers)) {
                  setStorages(d.providers);
                  loadedFlagsRef.current.storages = true;
                }
              })
          );
        }

        if (needUsers) {
          tasks.push(
            fetch('/api/admin-core?action=users')
              .then((r) => r.json())
              .then((d) => {
                if (Array.isArray(d.users)) {
                  setUsers(d.users);
                  loadedFlagsRef.current.users = true;
                }
              })
          );
        }

        await Promise.all(tasks);
        setLastSyncedAt(new Date());
      } catch (err) {
        if (!silent) notify('error', err.message);
      } finally {
        inFlightRef.current = false;
        setIsSyncing(false);
      }
    },
    [isUnlocked, activeTab]
  );

  useEffect(() => {
    if (!isUnlocked) return;
    syncScopedData({ silent: loadedFlagsRef.current.books });

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncScopedData({ silent: true });
      }
    }, 25000);

    let bc = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('anant_library_live_sync');
      bc.onmessage = (ev) => {
        if (ev?.data?.book) {
          const incoming = ev.data.book;
          setBooks((prev) => {
            const exists = prev.some((b) => String(b.id) === String(incoming.id));
            return exists
              ? prev.map((b) => (String(b.id) === String(incoming.id) ? { ...b, ...incoming } : b))
              : [incoming, ...prev];
          });
        } else {
          syncScopedData({ silent: true, forceAll: true });
        }
      };
    }

    return () => {
      clearInterval(intervalId);
      if (bc) bc.close();
    };
  }, [isUnlocked, syncScopedData]);

  const broadcastCatalogChange = (bookDelta = null) => {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('anant_library_live_sync');
      bc.postMessage({ type: 'CATALOG_UPDATED', ts: Date.now(), book: bookDelta });
      bc.close();
    }
    onCatalogUpdated?.(bookDelta);
  };

  const handleAdminLogout = async () => {
    try {
      await fetch('/api/admin-core', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
    } catch {
      // ignore
    }
    setIsUnlocked(false);
    logout();
    onNavigate('/login');
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!googleToken) {
      signInWithGoogle();
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin-core', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          googleAccessToken: googleToken,
          pin: pinInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin PIN failed');
      setIsUnlocked(true);
      setPinInput('');
    } catch (err) {
      notify('error', err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateBook = async (payload, msg) => {
    try {
      const mergedBook = { ...editingBook, ...payload };
      const res = await fetch('/api/admin-operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-book',
          ...mergedBook,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');

      const updatedRecord = data.book || mergedBook;
      setBooks((prev) =>
        prev.map((b) =>
          String(b.id) === String(updatedRecord.id || payload.bookId) ? { ...b, ...updatedRecord } : b
        )
      );
      notify('success', msg);
      setEditingBook(null);
      broadcastCatalogChange(updatedRecord);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleDeleteBook = async (bookId, title) => {
    if (!window.confirm(`Permanently delete "${title}"?`)) return;
    const res = await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete-book', bookId }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify('error', data.error || 'Delete failed');
      return;
    }
    notify('success', 'Book permanently deleted.');
    setBooks((prev) => prev.filter((b) => b.id !== bookId));
    broadcastCatalogChange({ id: bookId, _deleted: true });
  };

  const handleAddStorage = async ({ name, provider_type, config }) => {
    const res = await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add-storage',
        name,
        provider_type,
        config,
        is_admin_pool: true,
      }),
    });
    if (res.ok) {
      notify('success', 'Storage added!');
      await syncScopedData({ silent: false });
    }
  };

  const handleToggleStorage = async (providerId, currentActive) => {
    await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle-storage',
        providerId,
        is_active: !currentActive,
      }),
    });
    setStorages((prev) =>
      prev.map((s) => (s.id === providerId ? { ...s, is_active: !currentActive } : s))
    );
  };

  const handleDeleteStorage = async (providerId, name) => {
    if (!window.confirm(`Remove "${name}"?`)) return;
    await fetch('/api/admin-operations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete-storage', providerId }),
    });
    setStorages((prev) => prev.filter((s) => s.id !== providerId));
  };

  const handleUpdateUser = async (userId, updates, msg) => {
    const res = await fetch('/api/admin-core', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-user', userId, ...updates }),
    });
    if (res.ok) {
      notify('success', msg);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...updates } : u)));
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Permanently delete user "${u.full_name}"?`)) return;
    const deleteBooksToo = window.confirm(
      `Also delete all ${u.book_count || 0} books by ${u.full_name}? (Cancel = Keep books)`
    );
    const res = await fetch('/api/admin-core', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete-user',
        userId: u.id,
        deleteTheirBooks: deleteBooksToo,
      }),
    });
    if (res.ok) {
      notify('success', 'User permanently deleted.');
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      broadcastCatalogChange();
    }
  };

  const handleDownloadOfflineBackup = async () => {
    const res = await fetch('/api/admin-core?action=backup-export');
    const snapshot = await res.json();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AnantLibrary_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'Offline JSON backup downloaded!');
  };

  const handleRestoreOffline = async (e, mode) => {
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
      notify('success', `Restored ${data.restored.books} books & ${data.restored.users} users!`);
      await syncScopedData({ silent: false, forceAll: true });
      broadcastCatalogChange();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleUploadOnlineDrive = async () => {
    if (!googleToken) {
      signInWithGoogle();
      return;
    }
    const res = await fetch('/api/admin-core?action=backup-export');
    const snapshot = await res.json();
    const fileName = `AnantLibrary_CloudBackup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    const form = new FormData();
    form.append(
      'metadata',
      new Blob([JSON.stringify({ name: fileName, mimeType: 'application/json' })], {
        type: 'application/json',
      })
    );
    form.append('file', new Blob([JSON.stringify(snapshot)], { type: 'application/json' }));

    const driveRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
      { method: 'POST', headers: { Authorization: `Bearer ${googleToken}` }, body: form }
    );
    const driveData = await driveRes.json();
    if (driveData.id) {
      await fetch('/api/admin-core', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'backup-log',
          label: fileName,
          externalFileId: driveData.id,
          stats: snapshot.stats,
        }),
      });
      notify('success', 'Cloud snapshot saved to Google Drive!');
    }
  };

  const q = searchTerm.trim().toLowerCase();
  const filteredBooks = useMemo(() => {
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title?.toLowerCase().includes(q) ||
        b.author?.toLowerCase().includes(q) ||
        b.category?.toLowerCase().includes(q) ||
        b.submitter_name?.toLowerCase().includes(q) ||
        b.submitter_email?.toLowerCase().includes(q) ||
        b.storage_type?.toLowerCase().includes(q)
    );
  }, [books, q]);

  const existingCategories = useMemo(
    () => Array.from(new Set(books.map((b) => b.category).filter(Boolean))),
    [books]
  );

  const pendingBooks = useMemo(
    () => filteredBooks.filter((b) => b.approval_status === 'pending'),
    [filteredBooks]
  );

  const filteredUsers = useMemo(() => {
    if (!q) return users;
    return users.filter(
      (u) =>
        u.full_name?.toLowerCase().includes(q) ||
        u.username?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q)
    );
  }, [users, q]);

  const stats = useMemo(
    () => ({
      totalBooks: books.length,
      approvedBooks: books.filter((b) => b.approval_status === 'approved' && !b.is_hidden).length,
      pendingBooks: books.filter((b) => b.approval_status === 'pending').length,
      totalUsers: users.length,
      blockedUsers: users.filter((u) => u.status === 'blocked').length,
      activeStorages: storages.filter((s) => s.is_active).length,
    }),
    [books, users, storages]
  );

  const lastSyncedLabel = lastSyncedAt
    ? lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'Ready';

  if (!isUnlocked) {
    return (
      <div className="min-h-[100dvh] bg-zinc-950 text-zinc-100 flex flex-col">
        <header className="px-4 sm:px-8 py-4 bg-zinc-900/90 border-b border-zinc-800 flex items-center justify-between">
          <button
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Library
          </button>
          <button
            onClick={handleAdminLogout}
            className="flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </header>

        {banner.text && (
          <div className="px-4 py-2 text-xs font-medium text-center bg-red-500/20 text-red-300">
            {banner.text}
          </div>
        )}

        <form
          onSubmit={handleUnlock}
          className="max-w-sm w-full mx-auto my-auto p-6 sm:p-8 bg-zinc-900 rounded-3xl border border-zinc-800 shadow-2xl space-y-4 text-center"
        >
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-400">
            <ShieldCheck className="w-4 h-4" /> Second-Layer Security
          </div>
          <h2 className="text-lg font-bold">Unlock Admin Console</h2>
          <p className="text-xs text-zinc-400">
            Signed in as <span className="text-zinc-200">{user?.email || 'Guest'}</span>
          </p>
          <input
            type="password"
            inputMode="numeric"
            required
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter Secret Admin PIN"
            className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-700 text-center tracking-widest text-sm focus:outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold cursor-pointer"
          >
            {authLoading ? 'Verifying...' : 'Unlock Dashboard'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-100 flex flex-col lg:flex-row">
      <AdminSidebar
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        counts={{
          pending: stats.pendingBooks,
          totalBooks: stats.totalBooks,
          storages: storages.length,
          users: stats.totalUsers,
        }}
        isSyncing={isSyncing}
        lastSyncedLabel={lastSyncedLabel}
        onManualSync={() => syncScopedData({ silent: false, forceAll: true })}
        onBackToLibrary={() => onNavigate('/')}
        onLogout={handleAdminLogout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="px-4 sm:px-8 py-3.5 bg-zinc-900/60 border-b border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold">
              {activeTab === 'dashboard'
                ? 'Admin Dashboard Overview'
                : activeTab === 'upload'
                  ? 'Upload Book to Cloud / Drive'
                  : activeTab === 'review'
                    ? 'Submission Review Queue'
                    : activeTab === 'books'
                      ? 'All Website Books (Editable)'
                      : activeTab === 'storages'
                        ? 'Multi-Storage & Cloud Hub'
                        : activeTab === 'users'
                          ? 'User Access & Roles'
                          : 'System Backup & Restore'}
            </h2>
            <p className="text-xs text-zinc-400">
              Fast tab-scoped sync • Instant single-book updates
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search books, uploaders, users..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs sm:text-sm focus:outline-none focus:border-amber-500/60"
            />
          </div>
        </header>

        {banner.text && (
          <div
            className={`px-4 py-2 text-xs font-medium text-center ${
              banner.type === 'error'
                ? 'bg-red-500/20 text-red-300 border-b border-red-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border-b border-emerald-500/30'
            }`}
          >
            {banner.text}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
          {activeTab === 'dashboard' && (
            <AdminOverviewTab
              stats={stats}
              recentBooks={books}
              onNavigateTab={setActiveTab}
              onEditBook={setEditingBook}
            />
          )}

          {activeTab === 'upload' && (
            <AdminUploadTab
              session={session}
              storages={storages}
              existingCategories={existingCategories}
              onUploaded={(createdBook) => {
                if (createdBook) {
                  setBooks((prev) => [createdBook, ...prev]);
                }
                broadcastCatalogChange(createdBook);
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
              books={filteredBooks}
              isSyncing={isSyncing}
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
              onRestoreOffline={handleRestoreOffline}
              onUploadOnlineDrive={handleUploadOnlineDrive}
            />
          )}
        </main>
      </div>

      <AdminBookEditorModal
        book={editingBook}
        session={session}
        existingCategories={existingCategories}
        onClose={() => setEditingBook(null)}
        onSave={handleUpdateBook}
      />
    </div>
  );
}