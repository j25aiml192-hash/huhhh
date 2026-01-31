import React, { useState } from 'react';
import { api } from '../services/api';
import { searchMemoriesLocal } from '../lib/db';
import { useConnectionStore } from '../stores/connectionStore';
import type { MemoryResult } from '../types/api';
import './MemoryPage.css';

export function MemoryPage(): React.ReactElement {
    const { canUseLiveFeatures } = useConnectionStore();

    const [query, setQuery] = useState('');
    const [results, setResults] = useState<MemoryResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSearch = async (): Promise<void> => {
        if (!query.trim()) return;
        setIsSearching(true);
        setError(null);

        try {
            if (canUseLiveFeatures()) {
                const response = await api.searchMemories(query);
                setResults(response.results);
            } else {
                const localResults = await searchMemoriesLocal(query);
                setResults(localResults.map((m) => ({ ...m, score: 1.0 })));
            }
        } catch (e) {
            console.error('Search failed:', e);
            setError('Search failed.');
        } finally {
            setIsSearching(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent): void => {
        if (e.key === 'Enter') void handleSearch();
    };

    return (
        <div className="memory-page">
            <header className="memory-header">
                <h1>Memory Recall</h1>
                <p className="memory-subtitle">Search past conversations</p>
            </header>

            <div className="memory-search">
                <input
                    type="search"
                    placeholder="What did we decide about...?"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                />
                <button className="btn btn-primary" onClick={() => void handleSearch()} disabled={isSearching || !query.trim()}>
                    {isSearching ? '...' : 'Search'}
                </button>
            </div>

            {!canUseLiveFeatures() && (
                <div className="memory-offline-notice">Offline mode: local text search only</div>
            )}

            {error && <div className="memory-error">{error}</div>}

            {results.length > 0 && (
                <div className="memory-results">
                    <p className="results-count">{results.length} results</p>
                    {results.map((result) => (
                        <article key={result.id} className="memory-card">
                            <header className="memory-card-header">
                                <span className="memory-category">{result.category}</span>
                                <span className="memory-date">{new Date(result.timestamp).toLocaleDateString()}</span>
                            </header>
                            <p className="memory-text">{result.text}</p>
                            <footer className="memory-card-footer">
                                <span>Session: {result.session_id.slice(0, 8)}...</span>
                                {result.score < 1 && <span>{Math.round(result.score * 100)}% match</span>}
                            </footer>
                        </article>
                    ))}
                </div>
            )}

            {query && results.length === 0 && !isSearching && !error && (
                <div className="memory-empty">No memories found for "{query}"</div>
            )}
        </div>
    );
}
