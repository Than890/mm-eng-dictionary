'use client';

import React, { useState, useEffect, useRef } from 'react';
import { sendGAEvent } from '@next/third-parties/google';

interface DictionaryEntry {
  word: string;
  pos?: string;
  definition: string;
  source: 'mcfnlp';
}

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchedWord, setSearchedWord] = useState('');
  const [results, setResults] = useState<DictionaryEntry[]>([]);
  const [suggestions, setSuggestions] = useState<DictionaryEntry[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const suggestionRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Load history and favorites on mount
  useEffect(() => {
    const storedHistory = localStorage.getItem('dict_history');
    if (storedHistory) setHistory(JSON.parse(storedHistory));

    const storedFavorites = localStorage.getItem('dict_favorites');
    if (storedFavorites) setFavorites(JSON.parse(storedFavorites));

    // Handle clicks outside suggestions box to close it
    const handleOutsideClick = (e: MouseEvent) => {
      if (suggestionRef.current && !suggestionRef.current.contains(e.target as Node)) {
        setSuggestions([]);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Debounced/Real-time suggestions fetch
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const delayDebounce = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
        const data = await res.json();
        if (data.results) {
          // Only show top 6 suggestions
          setSuggestions(data.results.slice(0, 6));
        }
      } catch (error) {
        console.error('Error fetching suggestions:', error);
      }
    }, 200);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // Execute dictionary search
  const handleSearch = async (wordToSearch: string) => {
    const term = wordToSearch.trim();
    if (!term) return;

    setSearchQuery(term);
    setSearchedWord(term);
    setSuggestions([]);
    setLoading(true);

    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`);
      const data = await res.json();
      const searchResults = data.results || [];
      setResults(searchResults);

      // Track search query in Google Analytics
      sendGAEvent('event', 'search', { search_term: term });

      // Track queries that returned no definitions
      if (searchResults.length === 0) {
        sendGAEvent('event', 'search_unfound', { search_term: term });
      }

      // Add to search history
      const updatedHistory = [term, ...history.filter((w) => w !== term)].slice(0, 15);
      setHistory(updatedHistory);
      localStorage.setItem('dict_history', JSON.stringify(updatedHistory));
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setLoading(false);
    }
  };

  // Toggle favorite word
  const toggleFavorite = (word: string) => {
    let updated: string[];
    if (favorites.includes(word)) {
      updated = favorites.filter((w) => w !== word);
    } else {
      updated = [word, ...favorites];
      // Track bookmark additions in Google Analytics
      sendGAEvent('event', 'bookmark_add', { word: word });
    }
    setFavorites(updated);
    localStorage.setItem('dict_favorites', JSON.stringify(updated));
  };

  // Pronounce word using Web Speech Synthesis API
  const speakWord = (word: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const hasMyanmar = /[\u1000-\u109f]/.test(word);
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = hasMyanmar ? 'my-MM' : 'en-US';
      window.speechSynthesis.speak(utterance);

      // Track pronunciation events in Google Analytics
      sendGAEvent('event', 'pronounce_word', { word: word });
    }
  };

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 relative">
      {/* Animated Glowing Ambient Circles */}
      <div className="animated-bg" />

      {/* Header Panel */}
      <header className="flex flex-col md:flex-row items-center justify-between mb-10 gap-6 glass-panel rounded-3xl p-6 md:p-8 animate-fade-in">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-indigo-400 via-sky-400 to-blue-500 bg-clip-text text-transparent glow-text">
            အင်္ဂလိပ် - မြန်မာ အဘိဓာန်
          </h1>
          <p className="text-sm md:text-base text-zinc-400 font-light mt-2">
            Premium English-Myanmar Online Dictionary
          </p>
        </div>
      </header>

      {/* Main Search Panel */}
      <section className="mb-10 relative">
        <div className="relative flex items-center">
          {/* Search Icon */}
          <div className="absolute left-5 text-zinc-400 pointer-events-none">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          {/* Search Input Box */}
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setResults([]);
              setSearchedWord('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSearch(searchQuery);
            }}
            placeholder="Type an English or Myanmar word... (e.g. apple, ပန်းသီး, python)"
            className="w-full glass-input pl-14 pr-14 py-4.5 rounded-2xl text-base text-white placeholder-zinc-500 focus:outline-none"
          />

          {/* Clear Button */}
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSearchedWord('');
                setSuggestions([]);
                setResults([]);
                searchInputRef.current?.focus();
              }}
              className="absolute right-5 text-zinc-500 hover:text-zinc-300 p-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Suggestion Dropdown */}
        {suggestions.length > 0 && (
          <div
            ref={suggestionRef}
            className="absolute z-50 w-full left-0 mt-2 bg-[#12131a] rounded-2xl overflow-hidden border border-[#1e202b] shadow-2xl divide-y divide-[#1e202b]/50 max-h-96 overflow-y-auto"
          >
            {suggestions.map((entry, idx) => (
              <div
                key={idx}
                onClick={() => handleSearch(entry.word)}
                className="flex items-center justify-between px-6 py-3.5 hover:bg-white/5 cursor-pointer group transition duration-150"
              >
                <div className="flex items-center gap-3">
                  <span className="text-white font-semibold group-hover:text-indigo-400 transition">
                    {entry.word}
                  </span>
                  {entry.pos && entry.pos !== 'n/a' && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20 uppercase">
                      {entry.pos}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-400 max-w-[200px] md:max-w-md truncate">
                    {entry.definition}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in-up">
        
        {/* Left Column: Results Panel */}
        <main className="lg:col-span-2 space-y-6">
          
          {/* Results Header */}
          {results.length > 0 && (
            <div className="flex items-center justify-between p-4 glass-panel rounded-2xl">
              <div className="text-xs text-zinc-400">
                Found <span className="text-white font-bold">{results.length}</span> definitions matching your query
              </div>
            </div>
          )}

          {/* Loading Indicator */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-20 glass-panel rounded-3xl">
              <svg className="animate-spin h-10 w-10 text-indigo-500 mb-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-xs text-zinc-400 font-medium">Searching definitions...</span>
            </div>
          )}

          {/* Results List */}
          {!loading && results.length > 0 && (
            <div className="space-y-4 animate-fade-in">
              {results.map((entry, idx) => (
                <div key={idx} className="glass-panel rounded-2xl p-6 border border-white/5 hover:border-white/10 shadow-lg relative group transition duration-300 hover:-translate-y-0.5 animate-slide-in">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                      <h2 className="text-2xl font-bold text-white tracking-tight">{entry.word}</h2>
                      {entry.pos && entry.pos !== 'n/a' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-sky-500/10 text-sky-400 border border-sky-500/20">
                          {entry.pos}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-3">
                      {/* Text-to-Speech Speak button */}
                      <button
                        onClick={() => speakWord(entry.word)}
                        className="text-zinc-500 hover:text-indigo-400 transition duration-200"
                        title="Pronounce word"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                        </svg>
                      </button>

                      {/* Favorite button */}
                      <button
                        onClick={() => toggleFavorite(entry.word)}
                        className="text-zinc-500 hover:text-amber-400 transition duration-200"
                        title={favorites.includes(entry.word) ? 'Remove bookmark' : 'Add bookmark'}
                      >
                        <svg className="w-5 h-5" fill={favorites.includes(entry.word) ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.907c.961 0 1.367 1.231.588 1.81l-3.974 2.89a1 1 0 00-.364 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.89a1 1 0 00-1.176 0l-3.976 2.89c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.364-1.118l-3.974-2.89c-.779-.579-.373-1.81.588-1.81h4.907a1 1 0 00.95-.69l1.519-4.674z" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Definition box in Burmese */}
                  <div className="text-zinc-100 text-lg leading-relaxed select-all font-normal whitespace-pre-wrap">
                    {entry.definition}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty State when no results found */}
          {!loading && searchedWord && results.length === 0 && (
            <div className="flex flex-col items-center justify-center py-24 glass-panel rounded-3xl text-center">
              <svg className="w-16 h-16 text-zinc-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="text-lg font-bold text-white mb-2">No Definitions Found</h3>
              <p className="text-xs text-zinc-400 max-w-sm">
                We could not find definitions for <strong className="text-indigo-400">"{searchedWord}"</strong>. Try checking your spelling or search for another term.
              </p>
            </div>
          )}

          {/* Welcoming Dashboard Panel */}
          {!searchedWord && (
            <div className="glass-panel rounded-3xl p-6 md:p-8 space-y-6 animate-fade-in">
              <h3 className="text-xl font-bold text-white border-b border-white/5 pb-4">
                Welcome to the English-Myanmar Dictionary
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-indigo-400 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    How to Query
                  </h4>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Type any English or Myanmar word in the search box above. Suggestions will load as you type. Click Search or press Enter to load the translation.
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-indigo-400 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    Features
                  </h4>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Use the favorite button next to search results to save words. You can also view recent searches to quickly review queries later.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-indigo-950/20 border border-indigo-500/10 rounded-2xl flex items-start gap-4">
                <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-indigo-300 uppercase tracking-wider mb-1">Interactive Bidirectional Searches</h4>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Search over 110,000 translation items in both directions (English to Myanmar & Myanmar to English) with precise parts of speech. Results load in milliseconds.
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Right Column: Settings & Side Info Panel */}
        <aside className="space-y-8">
          
          {/* Recent Search History */}
          <div className="glass-panel rounded-3xl p-6">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center justify-between">
              <span>Recent Searches</span>
              {history.length > 0 && (
                <button
                  onClick={() => {
                    setHistory([]);
                    localStorage.removeItem('dict_history');
                  }}
                  className="text-[10px] text-zinc-500 hover:text-zinc-300 transition uppercase tracking-wide normal-case font-medium"
                >
                  Clear
                </button>
              )}
            </h3>

            {history.length === 0 ? (
              <p className="text-xs text-zinc-500 font-light py-4 text-center">
                Your recent searches will appear here.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {history.map((word, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSearch(word)}
                    className="px-3 py-1.5 rounded-xl border border-white/5 bg-white/3 hover:bg-white/7 text-xs text-zinc-300 hover:text-white transition duration-150"
                  >
                    {word}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Saved Bookmarks / Favorites */}
          <div className="glass-panel rounded-3xl p-6">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center justify-between">
              <span>Bookmarked Words</span>
              {favorites.length > 0 && (
                <button
                  onClick={() => {
                    setFavorites([]);
                    localStorage.removeItem('dict_favorites');
                  }}
                  className="text-[10px] text-zinc-500 hover:text-zinc-300 transition uppercase tracking-wide normal-case font-medium"
                >
                  Clear All
                </button>
              )}
            </h3>

            {favorites.length === 0 ? (
              <p className="text-xs text-zinc-500 font-light py-4 text-center">
                Bookmarked words will be saved here.
              </p>
            ) : (
              <div className="divide-y divide-white/5 max-h-72 overflow-y-auto">
                {favorites.map((word, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                  >
                    <button
                      onClick={() => handleSearch(word)}
                      className="text-xs text-zinc-300 hover:text-sky-400 hover:underline transition text-left"
                    >
                      {word}
                    </button>
                    <button
                      onClick={() => toggleFavorite(word)}
                      className="text-zinc-600 hover:text-red-400 p-1"
                      title="Remove bookmark"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
