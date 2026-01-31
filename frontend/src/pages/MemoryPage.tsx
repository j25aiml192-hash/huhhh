/**
 * Memory Page
 *
 * Semantic search over stored memories.
 */

import { useState } from 'react';
import { api, type MemoryResult } from '../services/api';
import { searchMemoriesLocal } from '../lib/db';
import { useConnectionStore } from '../stores/connectionStore';
import './MemoryPage.css';

export function MemoryPage() {
    const { canUseLiveFeatures } = useConnectionStore();

    const [query, setQuery] = useState('');
    const [results, setResults] = useState<MemoryResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [totalMemories, setTotalMemories] = useState(0);

    const handleSearch = async () => {
        if (!query.trim()) return;

        setIsSearching(true);
        setError(null);

        try {
            if (canUseLiveFeatures()) {
                // Search via backend (semantic)
                const response = await api.searchMemories(query);
                setResults(response.results);
                setTotalMemories(response.total_memories);
            } else {
                // Fallback to local text search
                const localResults = await searchMemoriesLocal(query);
                setResults(
                    localResults.map((m) => ({
                        ...m,
                        score: 1.0, // Local search doesn't have scores
                    }))
                );
            }
        } catch (e) {
            console.error('Search failed:', e);
            setError('Search failed. Try again or check backend connection.');
        } finally {
            setIsSearching(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSearch();
        }
    };

    const formatDate = (timestamp: string) => {
        return new Date(timestamp).toLocaleDateString([], {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    };

    const getCategoryLabel = (category: string) => {
        const labels: Record<string, string> = {
            decision: '🎯 Decision',
            name: '👤 Name',
            important: '⭐ Important',
            general: '📝 General',
        };
        return labels[category] || category;
    };

    return (
        <div className="memory-page">
            <header className="memory-header">
                <h1>Memory Recall</h1>
                <p className="memory-subtitle">
                    Search past conversations for decisions, names, and important details.
                </p>
            </header>

            <div className="memory-search">
                <input
                    type="search"
                    placeholder="What did we decide about...?"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    aria-label="Search memories"
                />
                <button
                    className="btn btn-primary"
                    onClick={handleSearch}
                    disabled={isSearching || !query.trim()}
                >
                    {isSearching ? '...' : 'Search'}
                </button>
            </div>

            {!canUseLiveFeatures() && (
                <div className="memory-offline-notice">
                    <p>Offline mode: Using local text search (limited accuracy)</p>
                </div>
            )}

            {error && (
                <div className="memory-error" role="alert">
                    {error}
                </div>
            )}

            {results.length > 0 && (
                <div className="memory-results" role="list" aria-label="Search results">
                    <p className="results-count">{results.length} results found</p>

                    {results.map((result) => (
                        <article key={result.id} className="memory-card">
                            <header className="memory-card-header">
                                <span className="memory-category">
                                    {getCategoryLabel(result.category)}
                                </span>
                                <span className="memory-date">{formatDate(result.timestamp)}</span>
                            </header>
                            <p className="memory-text">{result.text}</p>
                            <footer className="memory-card-footer">
                                <span className="memory-source">
                                    From session: {result.session_id.slice(0, 8)}...
                                </span>
                                {result.score < 1 && (
                                    <span className="memory-score">
                                        {Math.round(result.score * 100)}% match
                                    </span>
                                )}
                            </footer>
                        </article>
                    ))}
                </div>
            )}

            {query && results.length === 0 && !isSearching && !error && (
                <div className="memory-empty">
                    <p>No memories found for "{query}"</p>
                    <p>Try different keywords or phrases.</p>
                </div>
            )}

            {!query && (
                <div className="memory-tips">
                    <h2>Search Tips</h2>
                    <ul>
                        <li>"What did we decide about the project deadline?"</li>
                        <li>"Meeting with John"</li>
                        <li>"Important action items"</li>
                    </ul>
                </div>
            )}
        </div>
    );
}
