import { useState, useEffect } from 'react';
import {
  fetchGutenbergPage,
  fetchOpenLibraryPage,
  fetchInternetArchivePage,
} from '../services/externalBooksApi';

export function useExternalLibraries({ activeSection, searchQuery, selectedLanguage, selectedGenre }) {
  const [gutState, setGutState] = useState({ books: [], page: 1, loading: false });
  const [olState, setOlState] = useState({ books: [], page: 1, loading: false });
  const [iaState, setIaState] = useState({ books: [], page: 1, loading: false });

  useEffect(() => {
    if (activeSection !== 'otherlibraries' && !searchQuery.trim()) return;
    let cancelled = false;

    const timer = setTimeout(() => {
      const filters = {
        query: searchQuery,
        language: selectedLanguage,
        genre: selectedGenre,
        page: 1,
      };

      setGutState((prev) => ({ ...prev, page: 1, loading: true }));
      setOlState((prev) => ({ ...prev, page: 1, loading: true }));
      setIaState((prev) => ({ ...prev, page: 1, loading: true }));

      fetchGutenbergPage(filters).then((res) => {
        if (!cancelled) setGutState({ books: res, page: 1, loading: false });
      });

      fetchOpenLibraryPage(filters).then((res) => {
        if (!cancelled) setOlState({ books: res, page: 1, loading: false });
      });

      fetchInternetArchivePage(filters).then((res) => {
        if (!cancelled) setIaState({ books: res, page: 1, loading: false });
      });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeSection, searchQuery, selectedLanguage, selectedGenre]);

  const loadMore = async (fetcher, setter, currentPage) => {
    const nextPage = currentPage + 1;
    setter((prev) => ({ ...prev, loading: true }));
    const more = await fetcher({
      query: searchQuery,
      language: selectedLanguage,
      genre: selectedGenre,
      page: nextPage,
    });
    setter((prev) => ({
      books: [...prev.books, ...more],
      page: nextPage,
      loading: false,
    }));
  };

  return {
    gutState,
    olState,
    iaState,
    loadMoreGutenberg: () => loadMore(fetchGutenbergPage, setGutState, gutState.page),
    loadMoreOpenLibrary: () => loadMore(fetchOpenLibraryPage, setOlState, olState.page),
    loadMoreArchive: () => loadMore(fetchInternetArchivePage, setIaState, iaState.page),
  };
}