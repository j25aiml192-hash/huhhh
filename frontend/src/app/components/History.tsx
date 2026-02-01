import { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { Clock, Download, Search, Filter, ChevronRight, Loader2, AlertTriangle, Inbox } from 'lucide-react';
import { listSessions } from '@/services/api';
import type { SessionSummary } from '@/types/api';

interface Session {
    id: string;
    title: string;
    duration: string;
    durationMinutes: number;
    importance: 'high' | 'normal' | 'low';
    date: string;
    exported: boolean;
}

// Calculate duration between created_at and updated_at
function calculateDuration(createdAt: string, updatedAt: string): { display: string; minutes: number } {
    const start = new Date(createdAt);
    const end = new Date(updatedAt);
    const diffMs = end.getTime() - start.getTime();
    const diffMinutes = Math.max(1, Math.floor(diffMs / (1000 * 60)));

    if (diffMinutes < 60) {
        return { display: `${diffMinutes} min`, minutes: diffMinutes };
    }
    const hours = Math.floor(diffMinutes / 60);
    const mins = diffMinutes % 60;
    return { display: mins > 0 ? `${hours}h ${mins}m` : `${hours}h`, minutes: diffMinutes };
}

// Format date for display
function formatDate(timestamp: string): string {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
    });
}

// Determine importance based on entry count
function getImportance(entryCount: number): 'high' | 'normal' | 'low' {
    if (entryCount > 10) return 'high';
    if (entryCount > 3) return 'normal';
    return 'low';
}

// Convert API result to Session
function mapApiToSession(result: SessionSummary): Session {
    const duration = calculateDuration(result.created_at, result.updated_at);
    return {
        id: result.id,
        title: result.title || 'Untitled Session',
        duration: duration.display,
        durationMinutes: duration.minutes,
        importance: getImportance(result.entry_count),
        date: formatDate(result.created_at),
        exported: result.state === 'ended'
    };
}

export function History() {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    const fetchSessions = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const results = await listSessions(50);
            if (results && results.length > 0) {
                setSessions(results.map(mapApiToSession));
            } else {
                setSessions([]);
            }
        } catch {
            setError('Failed to load sessions');
            setSessions([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSessions();
    }, [fetchSessions]);

    // Filter sessions based on search query
    const filteredSessions = sessions.filter(session =>
        session.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const maxDuration = filteredSessions.length > 0
        ? Math.max(...filteredSessions.map(s => s.durationMinutes))
        : 1;

    const getImportanceConfig = (importance: string) => {
        if (importance === 'high')
            return { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.08)', label: 'Important' };
        if (importance === 'normal')
            return { color: '#0891b2', bg: 'rgba(8, 145, 178, 0.08)', label: 'Normal' };
        return { color: '#64748b', bg: 'rgba(100, 116, 139, 0.08)', label: 'Low' };
    };

    return (
        <div className="min-h-screen px-5 py-6 pb-28">
            {/* Header */}
            <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mb-6"
            >
                <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
                    Session History
                </h1>
                <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
                    Review past conversations
                </p>
            </motion.div>

            {/* Search & Filter */}
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                className="flex gap-3 mb-6"
            >
                {/* Search */}
                <div className="flex-1 relative">
                    <Search
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5"
                        strokeWidth={2}
                        style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                        type="search"
                        placeholder="Search sessions..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full card pl-11 pr-4 py-3.5 text-base transition-all focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                        style={{ color: 'var(--text-primary)', background: 'var(--card-bg)' }}
                    />
                </div>

                {/* Filter button */}
                <button
                    className="card px-4 py-3.5 flex items-center gap-2 transition-all hover:border-cyan-500"
                    aria-label="Filter sessions"
                >
                    <Filter className="w-5 h-5" style={{ color: 'var(--text-tertiary)' }} strokeWidth={2} />
                </button>
            </motion.div>

            {/* Loading State */}
            {isLoading && (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-8 h-8 animate-spin" style={{ color: '#0891b2' }} />
                </div>
            )}

            {/* Error State */}
            {error && !isLoading && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-4 mb-4 rounded-lg flex items-center gap-2"
                    style={{ background: 'rgba(220, 38, 38, 0.1)' }}
                >
                    <AlertTriangle className="w-4 h-4" style={{ color: '#dc2626' }} />
                    <span className="text-sm" style={{ color: '#dc2626' }}>{error}</span>
                    <button
                        onClick={fetchSessions}
                        className="ml-auto text-sm font-medium underline"
                        style={{ color: '#dc2626' }}
                    >
                        Retry
                    </button>
                </motion.div>
            )}

            {/* Empty State */}
            {!isLoading && !error && filteredSessions.length === 0 && (
                <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
                    <Inbox className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p className="text-lg">
                        {searchQuery ? 'No matching sessions' : 'No sessions yet'}
                    </p>
                    <p className="text-sm mt-2">
                        {searchQuery ? 'Try a different search term' : 'Start listening to create your first session'}
                    </p>
                </div>
            )}

            {/* Session List */}
            {!isLoading && (
                <div className="space-y-3">
                    {filteredSessions.map((session, index) => {
                        const config = getImportanceConfig(session.importance);
                        const durationPercent = (session.durationMinutes / maxDuration) * 100;

                        return (
                            <motion.button
                                key={session.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: 0.15 + index * 0.03 }}
                                className="w-full text-left card p-4 transition-all relative overflow-hidden"
                                whileHover={{ boxShadow: 'var(--card-shadow-lg)' }}
                                whileTap={{ scale: 0.99 }}
                                aria-label={`View session: ${session.title}`}
                            >
                                {/* Duration bar indicator */}
                                <div
                                    className="absolute bottom-0 left-0 h-1 rounded-r-full transition-all"
                                    style={{
                                        width: `${durationPercent}%`,
                                        background: config.color,
                                        opacity: 0.4
                                    }}
                                />

                                {/* Session content */}
                                <div className="flex items-start justify-between gap-3 mb-3">
                                    <div className="flex-1 min-w-0">
                                        <h3
                                            className="text-lg font-semibold mb-1.5 truncate"
                                            style={{ color: 'var(--text-primary)' }}
                                        >
                                            {session.title}
                                        </h3>
                                        <div className="flex items-center gap-3 text-sm" style={{ color: 'var(--text-muted)' }}>
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-3.5 h-3.5" strokeWidth={2} />
                                                {session.duration}
                                            </span>
                                            <span
                                                className="font-semibold"
                                                style={{ color: config.color }}
                                            >
                                                {config.label}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 flex-shrink-0">
                                        {/* Export indicator */}
                                        {session.exported && (
                                            <div
                                                className="w-8 h-8 rounded-lg flex items-center justify-center"
                                                style={{ background: 'rgba(5, 150, 105, 0.1)' }}
                                            >
                                                <Download className="w-4 h-4" style={{ color: '#059669' }} strokeWidth={2} />
                                            </div>
                                        )}

                                        {/* Arrow */}
                                        <ChevronRight className="w-5 h-5" style={{ color: 'var(--text-muted)' }} />
                                    </div>
                                </div>

                                {/* Date */}
                                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                                    {session.date}
                                </p>
                            </motion.button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

