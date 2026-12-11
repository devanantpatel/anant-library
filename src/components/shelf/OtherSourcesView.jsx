import React from 'react';
import { ExternalLink, Library, BookMarked, GraduationCap, Sparkles } from 'lucide-react';

const EXTERNAL_PORTALS = [
  {
    name: 'Open Library & Internet Archive',
    desc: 'Millions of scanned modern, classic, and rare books available to borrow & read online.',
    url: 'https://openlibrary.org',
    tag: 'Global Archive',
    icon: Library,
  },
  {
    name: 'National Digital Library of India (NDLI)',
    desc: 'IIT Kharagpur initiative featuring Indian literature, textbooks, and multi-language books.',
    url: 'https://ndl.iitkgp.ac.in',
    tag: 'Indian Literature',
    icon: GraduationCap,
  },
  {
    name: 'Standard Ebooks',
    desc: 'Professionally formatted public domain ebooks with modern typography and covers.',
    url: 'https://standardebooks.org/ebooks',
    tag: 'Curated EPUBs',
    icon: Sparkles,
  },
  {
    name: 'Google Books Free Collection',
    desc: 'Full-view public domain classics and academic reference volumes.',
    url: 'https://books.google.com',
    tag: 'Reference & Classics',
    icon: BookMarked,
  },
];

export default function OtherSourcesView({ searchQuery, shelfTheme }) {
  const filtered = EXTERNAL_PORTALS.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.desc.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="mb-5" style={{ color: shelfTheme.cardText }}>
        <h2 className="font-serif-display text-xl font-bold">Other Free Book Portals</h2>
        <p className="text-xs opacity-75">
          Explore partner archives and download EPUB/PDF files to read offline in MyUpload
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {filtered.map((portal) => {
          const Icon = portal.icon;
          return (
            <a
              key={portal.name}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                background: shelfTheme.cabinetBg,
                borderColor: shelfTheme.cabinetBorder,
                color: shelfTheme.cardText,
              }}
              className="p-5 rounded-2xl border-2 shadow-lg hover:scale-[1.01] transition flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    style={{
                      backgroundColor: shelfTheme.accentBg,
                      color: shelfTheme.accentText,
                    }}
                    className="p-2.5 rounded-xl"
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">{portal.name}</h3>
                    <span className="text-[10px] font-semibold opacity-75">{portal.tag}</span>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 opacity-70 shrink-0" />
              </div>

              <p className="text-xs opacity-80 leading-relaxed">{portal.desc}</p>
            </a>
          );
        })}
      </div>
    </div>
  );
}