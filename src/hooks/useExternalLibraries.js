import { useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchGutenbergPage,
  fetchOpenLibraryPage,
  fetchInternetArchivePage,
} from '../services/externalBooksApi';

export function useExternalLibraries({
  activeSection,
  searchQuery,
  selectedLanguage,
  selectedGenre,
}) {
  const [gutenbergBooks, setGutenbergBooks] = useState([]);
  const [gutenbergPage, setGutenbergPage] = useState(1);
  const [hasMoreGutenberg, setHasMoreGutenberg] = useState(true);
  const [loadingMoreGutenberg, setLoadingMoreGutenberg] = useState(false);

  const [openLibraryBooks, setOpenLibraryBooks] = useState([]);
  const [openLibraryPage, setOpenLibraryPage] = useState(1);
  const [hasMoreOpenLibrary, setHasMoreOpenLibrary] = useState(true);
  const [loadingMoreOpenLibrary, setLoadingMoreOpenLibrary] = useState(false);

  const [internetArchiveBooks, setInternetArchiveBooks] = useState([]);
  const [internetArchivePage, setInternetArchivePage] = useState(1);
  const [hasMoreInternetArchive, setHasMoreInternetArchive] = useState(true);
  const [loadingMoreInternetArchive, setLoadingMoreInternetArchive] = useState(false);

  const [isLoadingExternal, setIsLoadingExternal] = useState(false);
  const [externalError, setExternalError] = useState('');

  const requestIdRef = useRef(0);

  useEffect(() => {
    if (activeSection !== 'otherlibraries') return;

    const currentReqId = ++requestIdRef.current;
    setIsLoadingExternal(true);
    setExternalError('');

    const timer = setTimeout(async () => {
      try {
        const [gutRes, olRes, iaRes] = await Promise.allSettled([
          fetchGutenbergPage({
            page: 1,
            query: searchQuery,
            language: selectedLanguage,
            genre: selectedGenre,
          }),
          fetchOpenLibraryPage({
            page: 1,
            query: searchQuery,
            language: selectedLanguage,
            genre: selectedGenre,
          }),
          fetchInternetArchivePage({
            page: 1,
            query: searchQuery,
            language: selectedLanguage,
            genre: selectedGenre,
          }),
        ]);

        if (requestIdRef.current !== currentReqId) return;

        if (gutRes.status === 'fulfilled') {
          setGutenbergBooks(gutRes.value.books);
          setHasMoreGutenberg(gutRes.value.hasMore);
          setGutenbergPage(1);
        }

        if (olRes.status === 'fulfilled') {
          setOpenLibraryBooks(olRes.value.books);
          setHasMoreOpenLibrary(olRes.value.hasMore);
          setOpenLibraryPage(1);
        }

        if (iaRes.status === 'fulfilled') {
          setInternetArchiveBooks(iaRes.value.books);
          setHasMoreInternetArchive(iaRes.value.hasMore);
          setInternetArchivePage(1);
        }

        if (
          gutRes.status === 'rejected' &&
          olRes.status === 'rejected' &&
          iaRes.status === 'rejected'
        ) {
          setExternalError('Unable to reach external library servers. Please check your internet.');
        }
      } finally {
        if (requestIdRef.current === currentReqId) {
          setIsLoadingExternal(false);
        }
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [activeSection, searchQuery, selectedLanguage, selectedGenre]);

  const loadMoreGutenberg = useCallback(async () => {
    if (loadingMoreGutenberg || !hasMoreGutenberg) return;
    setLoadingMoreGutenberg(true);
    try {
      const nextPage = gutenbergPage + 1;
      const res = await fetchGutenbergPage({
        page: nextPage,
        query: searchQuery,
        language: selectedLanguage,
        genre: selectedGenre,
      });
      setGutenbergBooks((prev) => [...prev, ...res.books]);
      setHasMoreGutenberg(res.hasMore);
      setGutenbergPage(nextPage);
    } finally {
      setLoadingMoreGutenberg(false);
    }
  }, [
    loadingMoreGutenberg,
    hasMoreGutenberg,
    gutenbergPage,
    searchQuery,
    selectedLanguage,
    selectedGenre,
  ]);

  const loadMoreOpenLibrary = useCallback(async () => {
    if (loadingMoreOpenLibrary || !hasMoreOpenLibrary) return;
    setLoadingMoreOpenLibrary(true);
    try {
      const nextPage = openLibraryPage + 1;
      const res = await fetchOpenLibraryPage({
        page: nextPage,
        query: searchQuery,
        language: selectedLanguage,
        genre: selectedGenre,
      });
      setOpenLibraryBooks((prev) => [...prev, ...res.books]);
      setHasMoreOpenLibrary(res.hasMore);
      setOpenLibraryPage(nextPage);
    } finally {
      setLoadingMoreOpenLibrary(false);
    }
  }, [
    loadingMoreOpenLibrary,
    hasMoreOpenLibrary,
    openLibraryPage,
    searchQuery,
    selectedLanguage,
    selectedGenre,
  ]);

  const loadMoreInternetArchive = useCallback(async () => {
    if (loadingMoreInternetArchive || !hasMoreInternetArchive) return;
    setLoadingMoreInternetArchive(true);
    try {
      const nextPage = internetArchivePage + 1;
      const res = await fetchInternetArchivePage({
        page: nextPage,
        query: searchQuery,
        language: selectedLanguage,
        genre: selectedGenre,
      });
      setInternetArchiveBooks((prev) => [...prev, ...res.books]);
      setHasMoreInternetArchive(res.hasMore);
      setInternetArchivePage(nextPage);
    } finally {
      setLoadingMoreInternetArchive(false);
    }
  }, [
    loadingMoreInternetArchive,
    hasMoreInternetArchive,
    internetArchivePage,
    searchQuery,
    selectedLanguage,
    selectedGenre,
  ]);

  return {
    gutenbergBooks,
    loadMoreGutenberg,
    hasMoreGutenberg,
    loadingMoreGutenberg,
    openLibraryBooks,
    loadMoreOpenLibrary,
    hasMoreOpenLibrary,
    loadingMoreOpenLibrary,
    internetArchiveBooks,
    loadMoreInternetArchive,
    hasMoreInternetArchive,
    loadingMoreInternetArchive,
    isLoadingExternal,
    externalError,
  };
}