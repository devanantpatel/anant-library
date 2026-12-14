import React from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  Info,
  HardDrive,
  Lock,
  BookOpen,
  Mail,
} from 'lucide-react';

const CONTACT_EMAIL = 'devanantpatel@gmail.com';

export default function LegalInfoPage({ activeTab = 'privacy', onNavigate }) {
  const tabs = [
    { id: 'privacy', path: '/privacy', label: 'Privacy Policy', icon: ShieldCheck },
    { id: 'terms', path: '/terms', label: 'Terms of Service', icon: FileText },
    { id: 'about', path: '/about', label: 'About & Copyright', icon: Info },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#f7f2ea] text-zinc-900 flex flex-col">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-amber-900/15 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-900 hover:text-amber-700 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to AnantLibrary</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onNavigate(t.path)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-amber-800 text-white shadow-xs'
                    : 'bg-amber-900/5 hover:bg-amber-900/10 text-zinc-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.label}</span>
                <span className="sm:hidden">{t.label.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
        {activeTab === 'privacy' && (
          <article className="bg-white rounded-3xl border border-amber-900/15 shadow-sm p-6 sm:p-8 space-y-5">
            <div className="border-b border-zinc-200 pb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                Legal &amp; Data Protection
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1">Privacy Policy</h1>
              <p className="text-xs text-zinc-500 mt-1">Last Updated: December 2026</p>
            </div>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900 flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-700" /> 1. Information We Collect
              </h2>
              <p>
                AnantLibrary is built with an offline-first architecture. When you read books
                locally, your PDF/EPUB files, bookmarks, highlights, and reading progress are
                stored directly inside your browser&apos;s local <strong>IndexedDB</strong> storage.
              </p>
              <p>
                If you create an account or sign in with Google to publish books or sync shelves, we
                store only your basic profile details (Display Name, Username, Email Address, and
                optional Profile Photo) in our database.
              </p>
            </section>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900 flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-amber-700" /> 2. Google Drive &amp; OAuth Usage
              </h2>
              <p>
                When you link your Google Drive, AnantLibrary requests restricted{' '}
                <code className="px-1.5 py-0.5 rounded bg-zinc-100 text-xs">drive.file</code>{' '}
                permission. This allows the app to access only the dedicated{' '}
                <strong>AnantLibrary</strong> folder and files created or uploaded through this app—it
                cannot view, modify, or delete your other personal Google Drive files.
              </p>
            </section>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900">
                3. Data Sharing &amp; Third-Party Services
              </h2>
              <p>
                We do not sell, rent, or trade your personal information or reading history to third
                parties. Public book metadata you choose to publish to{' '}
                <strong>Community Uploads</strong> (Title, Author, Cover, and your Display Name) is
                visible to readers once approved.
              </p>
            </section>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900">
                4. Your Data Controls &amp; Contact
              </h2>
              <p>
                You can edit or delete your uploaded books, unlink your Google Drive backup, or
                clear your offline browser storage anytime from <strong>My Books</strong> or your{' '}
                <strong>User Dashboard</strong>. For account deletion or privacy inquiries, contact us
                at{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-amber-800 font-bold underline"
                >
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
            </section>
          </article>
        )}

        {activeTab === 'terms' && (
          <article className="bg-white rounded-3xl border border-amber-900/15 shadow-sm p-6 sm:p-8 space-y-5">
            <div className="border-b border-zinc-200 pb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                Platform Guidelines
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1">Terms of Service</h1>
              <p className="text-xs text-zinc-500 mt-1">Effective Date: December 2026</p>
            </div>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900">1. Acceptance of Terms</h2>
              <p>
                By accessing or using AnantLibrary (web or installed PWA), you agree to use the
                platform responsibly for personal reading, education, and lawful sharing of digital
                publications.
              </p>
            </section>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900">
                2. Community Uploads &amp; Content Responsibility
              </h2>
              <p>
                Users who upload PDFs, EPUBs, or external links to{' '}
                <strong>Community Uploads</strong> confirm that they own the distribution rights or
                that the work is in the public domain or Creative Commons licensed. Administrators
                reserve the right to review, hide, or remove any submission that violates copyright
                or platform policies.
              </p>
            </section>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900">3. External Public Libraries</h2>
              <p>
                The <strong>Other Libraries</strong> section connects to third-party public archives
                (such as Project Gutenberg, Open Library, and Internet Archive). Availability and
                licensing of those works are governed by their respective repositories.
              </p>
            </section>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900">4. Support &amp; Inquiries</h2>
              <p>
                For questions regarding these terms or platform support, reach out to{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-amber-800 font-bold underline"
                >
                  {CONTACT_EMAIL}
                </a>
                .
              </p>
            </section>
          </article>
        )}

        {activeTab === 'about' && (
          <article className="bg-white rounded-3xl border border-amber-900/15 shadow-sm p-6 sm:p-8 space-y-5">
            <div className="border-b border-zinc-200 pb-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                Universal Digital Reader
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1">
                About AnantLibrary &amp; Copyright
              </h1>
            </div>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-700" /> About the Project
              </h2>
              <p>
                AnantLibrary is an offline-first digital bookshelf and PDF/EPUB reader designed and
                developed by <strong>Anant Patel</strong>. It combines tactile wooden-shelf
                browsing, smart highlighting, notes, Google Drive sync, and community publishing in a
                lightweight installable web app.
              </p>
            </section>

            <section className="space-y-2 text-sm text-zinc-700 leading-relaxed">
              <h2 className="font-bold text-base text-zinc-900 flex items-center gap-2">
                <Mail className="w-4 h-4 text-amber-700" /> Contact &amp; Copyright Removal Requests
              </h2>
              <p>
                If you are a copyright owner and believe any user-submitted material on
                AnantLibrary infringes your rights, or if you have general feedback, please email
                us directly at{' '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="text-amber-800 font-bold underline"
                >
                  {CONTACT_EMAIL}
                </a>{' '}
                with the book title and proof of ownership for prompt review and removal.
              </p>
            </section>
          </article>
        )}
      </main>

      {/* Footer */}
      <footer className="py-4 px-4 border-t border-amber-900/15 bg-white/80 text-center text-xs text-zinc-600">
        AnantLibrary • Designed &amp; Developed by{' '}
        <a
          href="https://github.com/devanantpatel"
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold underline text-amber-900"
        >
          AnantPatel
        </a>
      </footer>
    </div>
  );
}