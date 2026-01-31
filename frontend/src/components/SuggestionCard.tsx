import React, { useState } from 'react';
import './SuggestionCard.css';

interface SuggestionCardProps {
    text: string;
    index: number;
}

export function SuggestionCard({ text, index }: SuggestionCardProps): React.ReactElement {
    const [copied, setCopied] = useState(false);

    const handleClick = async (): Promise<void> => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (e) {
            console.error('Failed to copy:', e);
        }
    };

    return (
        <button
            className={`suggestion-card ${copied ? 'suggestion-copied' : ''}`}
            onClick={() => void handleClick()}
        >
            <span className="suggestion-number">{index + 1}</span>
            <p className="suggestion-text">{text}</p>
            <span className="suggestion-action">{copied ? '✓' : '📋'}</span>
        </button>
    );
}

interface SuggestionListProps {
    suggestions: string[];
    isLoading?: boolean;
    error?: string | null;
}

export function SuggestionList({ suggestions, isLoading, error }: SuggestionListProps): React.ReactElement {
    if (isLoading) {
        return <div className="suggestion-loading">Generating suggestions...</div>;
    }

    if (error) {
        return <div className="suggestion-error">{error}</div>;
    }

    if (suggestions.length === 0) {
        return <div className="suggestion-empty">No suggestions yet.</div>;
    }

    return (
        <div className="suggestion-list">
            <p className="suggestion-label">AI Suggestions - Tap to copy</p>
            {suggestions.map((text, index) => (
                <SuggestionCard key={index} text={text} index={index} />
            ))}
        </div>
    );
}
