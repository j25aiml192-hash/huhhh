import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';

interface Memory {
    id: string;
    text: string;
    session_id: string;
    timestamp: string;
    category: string;
    score: number;
}

export default function MemoryPage() {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Memory[]>([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!query.trim()) return;

        setLoading(true);
        try {
            const data = await api.searchMemories(query);
            setResults(data.results);
            setSearched(true);
        } catch (error) {
            console.error('Failed to search memories:', error);
        } finally {
            setLoading(false);
        }
    };

    const getCategoryEmoji = (category: string) => {
        switch (category) {
            case 'decision': return '✓';
            case 'name': return '👤';
            case 'important': return '⭐';
            default: return '💬';
        }
    };

    return (
        <main className="page" role="main" aria-label="Memory Recall">
            <header className="page-header">
                <Link to="/" className="btn btn-icon" aria-label="Go back">
                    ←
                </Link>
                <h1 className="page-title">Memory</h1>
                <div />
            </header>

            <form onSubmit={handleSearch} className="mb-4">
                <label htmlFor="query" className="sr-only">
                    Search your memories
                </label>
                <input
                    id="query"
                    type="text"
                    className="input mb-2"
                    placeholder="Search for names, decisions, topics..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    disabled={loading || !query.trim()}
                >
                    {loading ? 'Searching...' : 'Search Memories'}
                </button>
            </form>

            {searched && results.length === 0 && (
                <p className="text-muted text-center">No memories found</p>
            )}

            <div className="flex flex-col gap-2" style={{ marginBottom: '80px' }}>
                {results.map((memory) => (
                    <div key={memory.id} className="card">
                        <div className="flex gap-2 mb-2">
                            <span aria-hidden="true">{getCategoryEmoji(memory.category)}</span>
                            <span
                                className="text-muted"
                                style={{ fontSize: 'var(--font-size-xs)', textTransform: 'uppercase' }}
                            >
                                {memory.category}
                            </span>
                        </div>
                        <p>{memory.text}</p>
                        <p className="text-muted" style={{ fontSize: 'var(--font-size-xs)', marginTop: 'var(--space-2)' }}>
                            Relevance: {Math.round(memory.score * 100)}%
                        </p>
                    </div>
                ))}
            </div>

            <nav className="nav" aria-label="Main navigation">
                <Link to="/" className="nav-link">🏠 Home</Link>
                <Link to="/live" className="nav-link">🎙️ Live</Link>
                <Link to="/history" className="nav-link">📋 History</Link>
                <Link to="/settings" className="nav-link">⚙️ Settings</Link>
            </nav>
        </main>
    );
}
