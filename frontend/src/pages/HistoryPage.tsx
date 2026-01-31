import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';

interface Session {
    id: string;
    created_at: string;
    updated_at: string;
    title: string | null;
    entry_count: number;
    is_active: boolean;
}

export default function HistoryPage() {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadSessions();
    }, []);

    const loadSessions = async () => {
        try {
            const data = await api.listSessions();
            setSessions(data);
        } catch (error) {
            console.error('Failed to load sessions:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const deleteSession = async (id: string) => {
        if (confirm('Delete this session? This cannot be undone.')) {
            try {
                await api.deleteSession(id);
                setSessions(sessions.filter(s => s.id !== id));
            } catch (error) {
                console.error('Failed to delete session:', error);
            }
        }
    };

    return (
        <main className="page" role="main" aria-label="Session History">
            <header className="page-header">
                <Link to="/" className="btn btn-icon" aria-label="Go back">
                    ←
                </Link>
                <h1 className="page-title">History</h1>
                <div />
            </header>

            {loading ? (
                <p className="text-muted text-center">Loading...</p>
            ) : sessions.length === 0 ? (
                <div className="text-center">
                    <p className="text-muted mb-4">No sessions yet</p>
                    <Link to="/live" className="btn btn-primary">
                        Start Your First Session
                    </Link>
                </div>
            ) : (
                <div className="flex flex-col gap-2" style={{ marginBottom: '80px' }}>
                    {sessions.map((session) => (
                        <div key={session.id} className="card flex justify-between items-center">
                            <div>
                                <p className="card-title">
                                    {session.title || formatDate(session.created_at)}
                                </p>
                                <p className="text-muted" style={{ fontSize: 'var(--font-size-sm)' }}>
                                    {session.entry_count} entries
                                </p>
                            </div>
                            <button
                                className="btn btn-icon"
                                onClick={() => deleteSession(session.id)}
                                aria-label="Delete session"
                                style={{ color: 'var(--color-error)' }}
                            >
                                🗑️
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <nav className="nav" aria-label="Main navigation">
                <Link to="/" className="nav-link">🏠 Home</Link>
                <Link to="/live" className="nav-link">🎙️ Live</Link>
                <Link to="/history" className="nav-link active">📋 History</Link>
                <Link to="/settings" className="nav-link">⚙️ Settings</Link>
            </nav>
        </main>
    );
}
