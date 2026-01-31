import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessionStore, type Session } from '../stores/sessionStore';
import './HistoryPage.css';

export function HistoryPage(): React.ReactElement {
    const navigate = useNavigate();
    const { sessions, loadSessions, deleteSession, isLoading } = useSessionStore();
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        void loadSessions();
    }, [loadSessions]);

    const filteredSessions = sessions.filter((session) => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        return session.title?.toLowerCase().includes(query) || session.id.toLowerCase().includes(query);
    });

    const handleSessionClick = (session: Session): void => {
        navigate(`/session/${session.id}`);
    };

    const handleDelete = (e: React.MouseEvent, sessionId: string): void => {
        e.stopPropagation();
        if (confirm('Delete this session?')) {
            void deleteSession(sessionId);
        }
    };

    const formatDate = (dateStr: string): string => {
        const date = new Date(dateStr);
        const today = new Date();
        if (date.toDateString() === today.toDateString()) {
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
                />
            </div>

            {isLoading ? (
                <div className="history-loading">Loading...</div>
            ) : filteredSessions.length === 0 ? (
                <div className="history-empty">No sessions found</div>
            ) : (
                <ul className="session-list">
                    {filteredSessions.map((session) => (
                        <li key={session.id}>
                            <button className="session-item" onClick={() => handleSessionClick(session)}>
                                <div className="session-content">
                                    <span className="session-title">{session.title || 'Untitled Session'}</span>
                                    <span className="session-meta">{session.entryCount} entries • {formatDate(session.updatedAt)}</span>
                                </div>
                                <div className="session-actions">
                                    {session.isActive && <span className="badge">Active</span>}
                                    <button className="btn btn-ghost" onClick={(e) => handleDelete(e, session.id)}>🗑️</button>
                                </div>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
