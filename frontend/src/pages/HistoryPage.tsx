/**
 * History Page
 *
 * List of past sessions with search/filter.
 */

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessionStore, type Session } from '../stores/sessionStore';
import './HistoryPage.css';

export function HistoryPage() {
    const navigate = useNavigate();
    const { sessions, loadSessions, deleteSession, isLoading } = useSessionStore();
    const [searchQuery, setSearchQuery] = useState('');

    // Load sessions on mount
    useEffect(() => {
        loadSessions();
    }, [loadSessions]);

    // Filter sessions
    const filteredSessions = sessions.filter((session) => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        return (
            session.title?.toLowerCase().includes(query) ||
            session.id.toLowerCase().includes(query)
        );
    });

    const handleSessionClick = (session: Session) => {
        navigate(`/session/${session.id}`);
    };

    const handleDelete = async (e: React.MouseEvent, sessionId: string) => {
        e.stopPropagation();
        if (confirm('Delete this session? This cannot be undone.')) {
            await deleteSession(sessionId);
        }
    };

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        const isToday = date.toDateString() === today.toDateString();

        if (isToday) {
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }
        return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    };

    return (
        <div className="history-page">
            <header className="history-header">
                <h1>Session History</h1>
                <p className="history-subtitle">{sessions.length} sessions</p>
            </header>

            <div className="history-search">
                <input
                    type="search"
                    placeholder="Search sessions..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search sessions"
                />
            </div>

            {isLoading ? (
                <div className="history-loading">
                    <div className="loading" />
                </div>
            ) : filteredSessions.length === 0 ? (
                <div className="history-empty">
                    <p>No sessions found</p>
                    {searchQuery && <p>Try a different search term</p>}
                </div>
            ) : (
                <ul className="session-list" role="list">
                    {filteredSessions.map((session) => (
                        <li key={session.id}>
                            <button
                                className="session-item"
                                onClick={() => handleSessionClick(session)}
                                aria-label={`Session: ${session.title || 'Untitled'}, ${session.entryCount} entries`}
                            >
                                <div className="session-content">
                                    <span className="session-title">
                                        {session.title || 'Untitled Session'}
                                    </span>
                                    <span className="session-meta">
                                        {session.entryCount} entries • {formatDate(session.updatedAt)}
                                    </span>
                                </div>
                                <div className="session-actions">
                                    {session.isActive && (
                                        <span className="badge badge-accent">Active</span>
                                    )}
                                    <button
                                        className="btn btn-ghost btn-icon"
                                        onClick={(e) => handleDelete(e, session.id)}
                                        aria-label="Delete session"
                                    >
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            width="18"
                                            height="18"
                                        >
                                            <polyline points="3 6 5 6 21 6" />
                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                        </svg>
                                    </button>
                                </div>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
