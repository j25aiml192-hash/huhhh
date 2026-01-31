export interface SessionSummary {
    id: string;
    created_at: string;
    updated_at: string;
    title: string | null;
    entry_count: number;
    state: string;
    is_active: boolean;
}

export interface MemoryResult {
    id: string;
    text: string;
    session_id: string;
    timestamp: string;
    category: string;
    score: number;
}

export interface MemorySearchResponse {
    results: MemoryResult[];
    query: string;
    total_memories: number;
}

export interface SuggestionResponse {
    suggestions: string[];
    session_id: string | null;
    model_used: boolean;
    generation_ms: number;
}

export interface HealthStatus {
    status: string;
}
