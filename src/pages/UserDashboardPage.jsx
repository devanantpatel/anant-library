import React, { useState, useEffect, useCallback } from 'react';
import UserSidebar from '../components/user/UserSidebar';
import UserPublishTab from '../components/user/UserPublishTab';
import UserBooksTab from '../components/user/UserBooksTab';
import UserProfileTab from '../components/user/UserProfileTab';
import UserBookEditModal from '../components/user/UserBookEditModal';

export default function UserDashboardPage({ session, onNavigate, onCatalogUpdated }) {
  const { user, googleToken, logout } = session;

  const [activeTab, setActiveTab] = useState('books'); // 'books' | 'publish' | 'profile'
  const [providers, setProviders] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [isSyncingBooks, setIsSyncingBooks] = useState(true);
  const [editingBook, setEditingBook] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (txt) => {
    setToastMsg(txt);
    setTimeout(() => setToastMsg(''), 3500);
  };

  useEffect(() => {
    if (!user) {
      onNavigate('/login');
    }
  }, [user, onNavigate]);

  const loadData = useCallback(
    async (silent = false) => {
      if (!user?.email) return;
      if (!silent) setIsSyncingBooks(true);
      try {
        const [provRes, subRes] = await Promise.all([
          fetch('/api/books-hub?action=providers'),
          fetch(`/api/books-hub?action=my-submissions&email=${encodeURIComponent(user.email)}`),
        ]);
        const [provData, subData] = await Promise.all([provRes.json(), subRes.json()]);
        if (Array.isArray(provData.providers)) setProviders(provData.providers);
        if (Array.isArray(subData.books)) setSubmissions(subData.books);
      } catch {
        // ignore offline
      } finally {
        setIsSyncingBooks(false);
      }
    },
    [user?.email]
  );

  useEffect(() => {
    loadData(false);
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') loadData(true);
    }, 12000);
    return () => clearInterval(id);
  }, [loadData]);

  const notifyLiveSync = useCallback(
    (bookDelta = null) => {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('anant_library_live_sync');
        bc.postMessage({ type: 'USER_BOOK_CHANGED', ts: Date.now(), book: bookDelta });
        bc.close();
      }
      onCatalogUpdated?.(bookDelta);
    },
    [onCatalogUpdated]
  );

  const handleToggleHideBook = async (b) => {
    const nextHidden = !b.is_hidden;
    const res = await fetch('/api/books-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'user-update-book',
        googleAccessToken: googleToken || undefined,
        userEmail: user.email,
        bookId: b.id,
        is_hidden: nextHidden,
      }),
    });
    if (res.ok) {
      const updated = { ...b, is_hidden: nextHidden };
      setSubmissions((prev) => prev.map((item) => (item.id === b.id ? updated : item)));
      showToast(b.is_hidden ? 'Book is now visible on shelf!' : 'Book hidden from public shelf.');
      notifyLiveSync(updated);
    }
  };

  const handleDeleteBook = async (b) => {
    if (!window.confirm(`Permanently delete "${b.title}" from AnantLibrary?`)) return;
    const res = await fetch('/api/books-hub', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'user-delete-book',
        googleAccessToken: googleToken || undefined,
        userEmail: user.email,
        bookId: b.id,
      }),
    });
    if (res.ok) {
      setSubmissions((prev) => prev.filter((item) => item.id !== b.id));
      showToast('Book deleted successfully.');
      notifyLiveSync({ id: b.id, _deleted: true });
    }
  };

  if (!user) return null;

  return (
    <div className="min-h-[100dvh] bg-[#f7f2ea] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col lg:flex-row">
      <UserSidebar
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        bookCount={submissions.length}
        onNavigate={onNavigate}
        onLogout={() => {
          logout();
          onNavigate('/');
        }}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="hidden lg:flex px-8 py-4 bg-white/80 dark:bg-zinc-900/70 border-b border-amber-900/10 dark:border-zinc-800 items-center justify-between">
          <div>
            <h1 className="text-lg font-bold">
              {activeTab === 'books'
                ? 'My Published & Uploaded Books'
                : activeTab === 'publish'
                  ? 'Publish a New Book'
                  : 'Profile, Drive & Password Settings'}
            </h1>
            <p className="text-xs text-zinc-500">
              Manage your uploaded books, edit covers/metadata, or update account security
            </p>
          </div>
        </header>

        {toastMsg && (
          <div className="px-4 py-2 text-xs font-medium text-center bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-b border-emerald-500/25">
            {toastMsg}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-5xl w-full mx-auto space-y-6">
          {activeTab === 'books' && (
            <UserBooksTab
              books={submissions}
              isSyncing={isSyncingBooks}
              onEditBook={setEditingBook}
              onToggleHide={handleToggleHideBook}
              onDeleteBook={handleDeleteBook}
              onGoPublish={() => setActiveTab('publish')}
            />
          )}

          {activeTab === 'publish' && (
            <UserPublishTab
              session={session}
              providers={providers}
              onPublished={(createdBook) => {
                if (createdBook) {
                  setSubmissions((prev) => [createdBook, ...prev]);
                }
                notifyLiveSync(createdBook);
                setActiveTab('books');
              }}
            />
          )}

          {activeTab === 'profile' && <UserProfileTab session={session} />}
        </main>
      </div>

      <UserBookEditModal
        book={editingBook}
        session={session}
        onClose={() => setEditingBook(null)}
        onSaved={(updatedBook) => {
          if (updatedBook) {
            setSubmissions((prev) =>
              prev.map((item) => (item.id === updatedBook.id ? { ...item, ...updatedBook } : item))
            );
          }
          showToast('Book details updated!');
          notifyLiveSync(updatedBook);
        }}
      />
    </div>
  );
}