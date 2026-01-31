import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';

export default function SuggestionsPage() {
    const [input, setInput] = useState('');
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;

        setLoading(true);
        try {
            const response = await api.getSuggestions(input);
            setSuggestions(response.suggestions);
        } catch (error) {
            console.error('Failed to get suggestions:', error);
            // Fallback suggestions
            setSuggestions([
                "Could you repeat that?",
                "That's interesting, tell me more.",
                "I understand. What do you think we should do?",
            ]);
        } finally {
            setLoading(false);
        }
    };

    const copySuggestion = (text: string) => {
        navigator.clipboard.writeText(text);
    };

    return (
        <main className="page" role="main" aria-label="Response Suggestions">
            <header className="page-header">
                <Link to="/" className="btn btn-icon" aria-label="Go back">
                    ←
                </Link>
                <h1 className="page-title">What Should I Say?</h1>
                <div />
            </header>

            <form onSubmit={handleSubmit} className="mb-4">
                <label htmlFor="utterance" className="sr-only">
                    What did the other person say?
                </label>
                <input
                    id="utterance"
                    type="text"
                    className="input mb-2"
                    placeholder="What did they say?"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    aria-describedby="utterance-hint"
                />
                <p id="utterance-hint" className="text-muted text-center mb-4" style={{ fontSize: 'var(--font-size-sm)' }}>
                    Type or paste what the other person said
                </p>
                <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    disabled={loading || !input.trim()}
                >
                    {loading ? 'Thinking...' : 'Get Suggestions'}
                </button>
            </form>

            <div className="flex flex-col gap-2" style={{ marginBottom: '80px' }}>
                {suggestions.map((suggestion, index) => (
                    <button
                        key={index}
                        className="card"
                        onClick={() => copySuggestion(suggestion)}
                        style={{ textAlign: 'left', cursor: 'pointer' }}
                        aria-label={`Copy suggestion: ${suggestion}`}
                    >
                        <p className="caption-text">{suggestion}</p>
                        <p className="text-muted" style={{ fontSize: 'var(--font-size-xs)', marginTop: 'var(--space-2)' }}>
                            Tap to copy
                        </p>
                    </button>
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
