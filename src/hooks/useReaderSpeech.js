import { useCallback, useEffect, useRef, useState } from 'react';

function splitIntoChunks(rawText) {
  const cleaned = String(rawText || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return [];

  const sentences = cleaned.match(/[^.!?।]+[.!?।]+|[^.!?।]+$/g) || [cleaned];
  const chunks = [];

  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    if (trimmed.length <= 220) {
      chunks.push(trimmed);
    } else {
      const words = trimmed.split(/\s+/);
      let current = '';
      for (const w of words) {
        if ((current + ' ' + w).trim().length > 220) {
          if (current) chunks.push(current.trim());
          current = w;
        } else {
          current = (current + ' ' + w).trim();
        }
      }
      if (current) chunks.push(current);
    }
  }

  return chunks;
}

function hasDevanagari(text) {
  return /[\u0900-\u097F]/.test(String(text || ''));
}

export function useReaderSpeech() {
  const isSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';

  const [voices, setVoices] = useState([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [rate, setRate] = useState(1);
  const [status, setStatus] = useState('idle'); // 'idle' | 'playing' | 'paused'
  const [chunkIndex, setChunkIndex] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [activeChunkText, setActiveChunkText] = useState('');
  const [activeWordText, setActiveWordText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const chunksRef = useRef([]);
  const indexRef = useRef(0);
  const rateRef = useRef(rate);
  const voiceURIRef = useRef(selectedVoiceURI);
  const onFinishedRef = useRef(null);
  const fallbackTimerRef = useRef(null);
  const playingRef = useRef(false);

  rateRef.current = rate;
  voiceURIRef.current = selectedVoiceURI;

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current) {
      clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isSupported) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      setVoices(list);
      if (list.length > 0 && !voiceURIRef.current) {
        const preferred =
          list.find((v) => /en/i.test(v.lang)) || list[0];
        setSelectedVoiceURI(preferred.voiceURI || preferred.name || '');
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    };
  }, [isSupported]);

  const stop = useCallback(() => {
    clearFallbackTimer();
    playingRef.current = false;
    if (isSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    setStatus('idle');
    setChunkIndex(0);
    setTotalChunks(0);
    setActiveChunkText('');
    setActiveWordText('');
    setErrorMsg('');
  }, [clearFallbackTimer, isSupported]);

  const speakChunkAt = useCallback(
    (idx) => {
      if (!isSupported || !playingRef.current) return;
      const chunks = chunksRef.current;
      if (idx >= chunks.length) {
        const cb = onFinishedRef.current;
        stop();
        cb?.();
        return;
      }

      clearFallbackTimer();
      indexRef.current = idx;
      const text = chunks[idx];
      setChunkIndex(idx + 1);
      setActiveChunkText(text);

      const words = text.split(/\s+/).filter(Boolean);
      setActiveWordText(words[0] || '');

      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.rate = rateRef.current;

      const availableVoices = window.speechSynthesis.getVoices() || voices;
      let chosenVoice = availableVoices.find(
        (v) => v.voiceURI === voiceURIRef.current || v.name === voiceURIRef.current
      );

      if (hasDevanagari(text)) {
        const hindiVoice = availableVoices.find((v) => /^hi/i.test(v.lang));
        if (hindiVoice) chosenVoice = hindiVoice;
      }

      if (chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang;
      }

      let sawBoundary = false;

      utterance.onboundary = (event) => {
        if (event.name === 'word' || typeof event.charIndex === 'number') {
          sawBoundary = true;
          const start = event.charIndex || 0;
          const len = event.charLength || 0;
          let word = '';
          if (len > 0) {
            word = text.slice(start, start + len).trim();
          } else {
            const rest = text.slice(start);
            word = rest.split(/\s+/)[0] || '';
          }
          if (word) setActiveWordText(word);
        }
      };

      utterance.onend = () => {
        clearFallbackTimer();
        if (!playingRef.current) return;
        speakChunkAt(idx + 1);
      };

      utterance.onerror = (e) => {
        clearFallbackTimer();
        if (e?.error === 'interrupted' || e?.error === 'canceled') return;
        if (!playingRef.current) return;
        setErrorMsg(e?.error || 'Speech synthesis error.');
        speakChunkAt(idx + 1);
      };

      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
        setStatus('playing');

        // Fallback karaoke progression if browser doesn't fire onboundary (common for Hindi/some voices)
        if (words.length > 1) {
          let wIdx = 0;
          const stepMs = Math.max(220, Math.round(420 / Math.max(0.5, rateRef.current)));
          fallbackTimerRef.current = setInterval(() => {
            if (!playingRef.current || sawBoundary) return;
            wIdx = (wIdx + 1) % words.length;
            setActiveWordText(words[wIdx]);
          }, stepMs);
        }
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to start speech.');
        stop();
      }
    },
    [clearFallbackTimer, isSupported, stop, voices]
  );

  const speakText = useCallback(
    (rawText, options = {}) => {
      if (!isSupported) {
        setErrorMsg('Read-aloud is not supported in this browser.');
        return;
      }
      const chunks = splitIntoChunks(rawText);
      if (chunks.length === 0) {
        setErrorMsg('No readable text found on this page.');
        return;
      }

      stop();
      chunksRef.current = chunks;
      onFinishedRef.current = options?.onFinished || null;
      playingRef.current = true;
      setTotalChunks(chunks.length);
      speakChunkAt(0);
    },
    [isSupported, speakChunkAt, stop]
  );

  const pause = useCallback(() => {
    if (!isSupported) return;
    clearFallbackTimer();
    try {
      window.speechSynthesis.pause();
    } catch {
      // Ignore
    }
    setStatus('paused');
  }, [clearFallbackTimer, isSupported]);

  const resume = useCallback(() => {
    if (!isSupported) return;
    try {
      window.speechSynthesis.resume();
    } catch {
      // Ignore
    }
    setStatus('playing');
  }, [isSupported]);

  const changeRate = useCallback((nextRate) => {
    setRate(nextRate);
    rateRef.current = nextRate;
    if (playingRef.current && chunksRef.current.length > 0) {
      speakChunkAt(indexRef.current);
    }
  }, [speakChunkAt]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isSupported,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    rate,
    changeRate,
    status,
    chunkIndex,
    totalChunks,
    activeChunkText,
    activeWordText,
    errorMsg,
    speakText,
    pause,
    resume,
    stop,
  };
}

export default useReaderSpeech;