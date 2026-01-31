/**
 * API Response Types
 */

export interface TranscriptionResult {
    text: string;
    segments: Array<{
        start: number;
        end: number;
        text: string;
    }>;
    language: string;
    confidence: number;
    is_partial: boolean;
}

export interface SuggestionResponse {
    suggestions: string[];
    session_id?: string;
}

export interface SessionSummary {
    id: string;
    created_at: string;
    updated_at: string;
    title: string | null;
    entry_count: number;
    is_active: boolean;
}

export interface SessionDetail {
    id: string;
    created_at: string;
    updated_at: string;
    title: string | null;
    transcript: TranscriptEntry[];
    context_summary: string;
    is_active: boolean;
}

export interface TranscriptEntry {
    text: string;
    timestamp: string;
    speaker: string;
    confidence: number;
}

export interface MemoryResult {
    id: string;
    text: string;
    session_id: string;
    timestamp: string;
    category: string;
    score: number;
}

export interface SearchResponse {
    results: MemoryResult[];
    query: string;
    total_memories: number;
}
