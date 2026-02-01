import { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import { Brain, Tag, Clock, ChevronDown, Loader2, AlertTriangle, Search } from 'lucide-react';
import { searchMemories } from '@/services/api';
import type { MemoryResult } from '@/types/api';

interface Memory {
    id: string;
    title: string;
    summary: string;
    tags: string[];
    timestamp: string;
    timeGroup: 'today' | 'yesterday' | 'week' | 'older';
}

// Determine time group based on timestamp
function getTimeGroup(timestamp: string): 'today' | 'yesterday' | 'week' | 'older' {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffHours < 24) return 'today';
    if (diffDays < 2) return 'yesterday';
    if (diffDays < 7) return 'week';
    return 'older';
}

// Format timestamp for display
function formatTimestamp(timestamp: string): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${diffHours} hours ago`;
    if (diffDays === 1) return 'Yesterday';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Extract tags from category
function extractTags(category: string): string[] {
    if (!category) return [];
    return category.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
}

// Convert API result to Memory
function mapApiToMemory(result: MemoryResult): Memory {
    const tags = extractTags(result.category);
    return {
        id: result.id,
        title: result.text.slice(0, 50) + (result.text.length > 50 ? '...' : ''),
        summary: result.text,
        tags: tags.length > 0 ? tags : ['general'],
        timestamp: formatTimestamp(result.timestamp),
        timeGroup: getTimeGroup(result.timestamp)
    };
}

export function Recall() {
    const [memories, setMemories] = useState<Memory[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    const fetchMemories = useCallback(async (query: string = '') => {
        setIsLoading(true);
        setError(null);
        try {
            const result = await searchMemories(query || 'recent conversations', 10);
            if (result.results && result.results.length > 0) {
                setMemories(result.results.map(mapApiToMemory));
            } else {
                setMemories([]);
            }
        } catch {
            setError('Failed to load memories');
            setMemories([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMemories();
    }, [fetchMemories]);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        fetchMemories(searchQuery);
    };

    const groupedMemories = memories.reduce((acc, memory) => {
        if (!acc[memory.timeGroup]) {
            acc[memory.timeGroup] = [];
        }
        acc[memory.timeGroup].push(memory);
        return acc;
    }, {} as Record<string, Memory[]>);

    const timeLabels: Record<string, string> = {
        today: 'TODAY',
        yesterday: 'YESTERDAY',
        week: 'THIS WEEK',
        older: 'OLDER'
    };

    const getTagConfig = (tag: string) => {
        if (tag === 'important' || tag === 'urgent')
            return { color: '#dc2626', bg: 'rgba(220, 38, 38, 0.08)' };
        if (tag === 'work')
            return { color: '#0891b2', bg: 'rgba(8, 145, 178, 0.08)' };
        if (tag === 'money')
            return { color: '#059669', bg: 'rgba(5, 150, 105, 0.08)' };
        return { color: '#7c3aed', bg: 'rgba(124, 58, 237, 0.08)' };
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
                    Memory Timeline
                </h1>
                <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
                    Key moments from your conversations
                </p>
            </motion.div>

            {/* Search */}
            <motion.form
                onSubmit={handleSearch}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                className="mb-4"
            >
                <div className="relative">
                    <Search
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5"
                        strokeWidth={2}
                        style={{ color: 'var(--text-muted)' }}
                    />
                    <input
                        type="search"
                        placeholder="Search memories..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full card pl-11 pr-4 py-3.5 text-base transition-all focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                        style={{ color: 'var(--text-primary)', background: 'var(--card-bg)' }}
                    />
                </div>
            </motion.form>

            {/* Filter */}
            <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                className="card px-4 py-3 mb-6 flex items-center gap-2 transition-all w-auto"
                whileHover={{ borderColor: '#0891b2' }}
            >
                <Tag className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} strokeWidth={2} />
                <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                    All tags
                </span>
                <ChevronDown className="w-4 h-4 ml-1" style={{ color: 'var(--text-muted)' }} strokeWidth={2} />
            </motion.button>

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
                        onClick={() => fetchMemories(searchQuery)}
                        className="ml-auto text-sm font-medium underline"
                        style={{ color: '#dc2626' }}
                    >
                        Retry
                    </button>
                </motion.div>
            )}

            {/* Empty State */}
            {!isLoading && !error && memories.length === 0 && (
                <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
                    <Brain className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p className="text-lg">No memories found</p>
                    <p className="text-sm mt-2">Start a conversation to build your memory timeline</p>
                </div>
            )}

            {/* Timeline */}
            {!isLoading && (
                <div className="space-y-8">
                    {Object.entries(groupedMemories).map(([timeGroup, items], groupIndex) => (
                        <motion.div
                            key={timeGroup}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: 0.15 + groupIndex * 0.05 }}
                        >
                            {/* Time divider */}
                            <div className="flex items-center gap-3 mb-4">
                                <div
                                    className="w-2.5 h-2.5 rounded-full"
                                    style={{ background: '#0891b2' }}
                                />
                                <span
                                    className="text-xs font-bold tracking-wider uppercase"
                                    style={{ color: '#0891b2' }}
                                >
                                    {timeLabels[timeGroup] || timeGroup.toUpperCase()}
                                </span>
                                <div className="flex-1 h-px" style={{ background: 'var(--bg-muted)' }} />
                            </div>

                            {/* Memory cards */}
                            <div className="space-y-3 pl-5 border-l-2" style={{ borderColor: 'rgba(8, 145, 178, 0.2)' }}>
                                {items.map((memory, index) => (
                                    <motion.div
                                        key={memory.id}
                                        initial={{ opacity: 0, x: -5 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ duration: 0.25, delay: 0.2 + groupIndex * 0.05 + index * 0.03 }}
                                        className="card p-4 ml-3 transition-all cursor-pointer"
                                        whileHover={{ boxShadow: 'var(--card-shadow-lg)' }}
                                    >
                                        {/* Memory header */}
                                        <div className="flex items-start gap-3 mb-3">
                                            <div
                                                className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                                                style={{ background: 'linear-gradient(135deg, #d97706, #f59e0b)' }}
                                            >
                                                <Brain className="w-4 h-4 text-white" strokeWidth={2} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h3
                                                    className="text-lg font-semibold mb-0.5 truncate"
                                                    style={{ color: 'var(--text-primary)' }}
                                                >
                                                    {memory.title}
                                                </h3>
                                                <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                                                    <Clock className="w-3 h-3" strokeWidth={2} />
                                                    <span>{memory.timestamp}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Summary */}
                                        <p
                                            className="text-sm leading-relaxed mb-3"
                                            style={{ color: 'var(--text-secondary)' }}
                                        >
                                            {memory.summary}
                                        </p>

                                        {/* Tags */}
                                        <div className="flex items-center gap-2 flex-wrap">
                                            {memory.tags.map((tag) => {
                                                const config = getTagConfig(tag);
                                                return (
                                                    <span
                                                        key={tag}
                                                        className="px-2.5 py-1 rounded-md text-xs font-semibold"
                                                        style={{
                                                            background: config.bg,
                                                            color: config.color
                                                        }}
                                                    >
                                                        #{tag}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
}

