/**
 * Suggestion Card Component
 *
 * Displays an AI-generated response suggestion.
 * Tap to copy to clipboard or speak.
 */

import { useState } from 'react';
import './SuggestionCard.css';

interface SuggestionCardProps {
    text: string;
    index: number;
    onCopy?: (text: string) => void;
}

export function SuggestionCard({ text, index, onCopy }: SuggestionCardProps) {
    const [copied, setCopied] = useState(false);

    const handleClick = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            onCopy?.(text);

            setTimeout(() => setCopied(false), 2000);
        } catch (e) {
            console.error('Failed to copy:', e);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick();
        }
    };

    return (
        <div
            className={`suggestion-card ${copied ? 'suggestion-copied' : ''}`}
            role="button"
            tabIndex={0}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            aria-label={`Suggestion ${index + 1}: ${text}. Tap to copy.`}
        >
            <span className="suggestion-number" aria-hidden="true">
                {index + 1}
            </span>
            <p className="suggestion-text">{text}</p>
            <span className="suggestion-action" aria-hidden="true">
                {copied ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                )}
            </span>
        </div>
    );
}

/**
 * Suggestion List Component
 */
interface SuggestionListProps {
    suggestions: string[];
    isLoading?: boolean;
    error?: string | null;
}

export function SuggestionList({
    suggestions,
    isLoading,
    error,
}: SuggestionListProps) {
    if (isLoading) {
        return (
            <div className="suggestion-loading" aria-live="polite">
                <div className="loading" aria-label="Generating suggestions..." />
                <p>Generating suggestions...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="suggestion-error" role="alert">
                <p>{error}</p>
            </div>
        );
    }

    if (suggestions.length === 0) {
        return (
            <div className="suggestion-empty">
                <p>No suggestions yet. Start a conversation to get response ideas.</p>
            </div>
        );
    }

    return (
        <div className="suggestion-list" role="list" aria-label="Response suggestions">
            <p className="suggestion-label" aria-hidden="true">
                <span className="badge badge-accent">AI Suggestions</span>
                Tap to copy
            </p>
            {suggestions.map((text, index) => (
                <SuggestionCard key={index} text={text} index={index} />
            ))}
        </div>
    );
}
