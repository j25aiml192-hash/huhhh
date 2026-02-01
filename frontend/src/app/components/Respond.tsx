import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, AlertCircle, MessageCircle, HelpCircle, Sparkles, Loader2 } from 'lucide-react';
import { getSuggestions } from '@/services/api';

interface Response {
    id: string;
    text: string;
    intent: 'agree' | 'ask' | 'clarify' | 'urgent';
}

// Map suggestion text to intent based on keywords
function inferIntent(text: string): 'agree' | 'ask' | 'clarify' | 'urgent' {
    const lowerText = text.toLowerCase();
    if (lowerText.includes('yes') || lowerText.includes('agree') || lowerText.includes('understand') || lowerText.includes('makes sense')) {
        return 'agree';
    }
    if (lowerText.includes('?') || lowerText.includes('could you') || lowerText.includes('can you') || lowerText.includes('what') || lowerText.includes('how')) {
        return 'ask';
    }
    if (lowerText.includes('urgent') || lowerText.includes('emergency') || lowerText.includes('leave')) {
        return 'urgent';
    }
    return 'clarify';
}

export function Respond() {
    const [selectedResponse, setSelectedResponse] = useState<string | null>(null);
    const [responses, setResponses] = useState<Response[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Default fallback responses
    const fallbackResponses: Response[] = [
        { id: 'fb-1', text: 'Yes, I understand', intent: 'agree' },
        { id: 'fb-2', text: 'Could you repeat that?', intent: 'ask' },
        { id: 'fb-3', text: 'I need a moment to think', intent: 'clarify' },
        { id: 'fb-4', text: 'I need to leave urgently', intent: 'urgent' },
    ];

    const fetchSuggestions = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            // Use a placeholder last utterance since we don't have context
            const result = await getSuggestions('Continue the conversation', undefined, undefined);
            if (result.suggestions && result.suggestions.length > 0) {
                setResponses(result.suggestions.map((text, index) => ({
                    id: `sug-${index}`,
                    text,
                    intent: inferIntent(text)
                })));
            } else {
                setResponses(fallbackResponses);
            }
        } catch {
            setError('Failed to load suggestions');
            setResponses(fallbackResponses);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchSuggestions();
    }, [fetchSuggestions]);

    const handleSelect = (id: string) => {
        setSelectedResponse(id);
        setTimeout(() => {
            setSelectedResponse(null);
        }, 2000);
    };

    const getIntentConfig = (intent: string) => {
        switch (intent) {
            case 'agree':
                return { icon: Check, color: '#059669', bg: 'rgba(5, 150, 105, 0.08)', label: 'AGREE' };
            case 'ask':
                return { icon: HelpCircle, color: '#0891b2', bg: 'rgba(8, 145, 178, 0.08)', label: 'ASK' };
            case 'clarify':
                return { icon: MessageCircle, color: '#7c3aed', bg: 'rgba(124, 58, 237, 0.08)', label: 'CLARIFY' };
            case 'urgent':
                return { icon: AlertCircle, color: '#dc2626', bg: 'rgba(220, 38, 38, 0.08)', label: 'URGENT' };
            default:
                return { icon: MessageCircle, color: '#0891b2', bg: 'rgba(8, 145, 178, 0.08)', label: '' };
        }
    };

    const groupedResponses = responses.reduce((acc, response) => {
        if (!acc[response.intent]) {
            acc[response.intent] = [];
        }
        acc[response.intent].push(response);
        return acc;
    }, {} as Record<string, Response[]>);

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
                    Quick Responses
                </h1>
                <p className="text-base" style={{ color: 'var(--text-secondary)' }}>
                    Tap any response to send instantly
                </p>
            </motion.div>

            {/* Context Card */}
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
                className="card p-4 mb-6"
                style={{ background: 'linear-gradient(145deg, #ecfeff, #f0fdfa)' }}
            >
                <div className="flex items-center gap-3">
                    <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center"
                        style={{ background: 'linear-gradient(135deg, #0891b2, #0d9488)' }}
                    >
                        <Sparkles className="w-5 h-5 text-white" strokeWidth={2} />
                    </div>
                    <div>
                        <h3 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                            Context-Aware Suggestions
                        </h3>
                        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                            Based on your conversation
                        </p>
                    </div>
                </div>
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
                    <AlertCircle className="w-4 h-4" style={{ color: '#dc2626' }} />
                    <span className="text-sm" style={{ color: '#dc2626' }}>{error}</span>
                    <button
                        onClick={fetchSuggestions}
                        className="ml-auto text-sm font-medium underline"
                        style={{ color: '#dc2626' }}
                    >
                        Retry
                    </button>
                </motion.div>
            )}

            {/* Grouped Responses */}
            {!isLoading && (
                <div className="space-y-6">
                    {Object.entries(groupedResponses).map(([intent, items], groupIndex) => {
                        const config = getIntentConfig(intent);
                        const IntentIcon = config.icon;

                        return (
                            <motion.div
                                key={intent}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: 0.15 + groupIndex * 0.05 }}
                            >
                                {/* Intent Label */}
                                <div className="flex items-center gap-2 mb-3 px-1">
                                    <div
                                        className="w-7 h-7 rounded-lg flex items-center justify-center"
                                        style={{ background: config.bg }}
                                    >
                                        <IntentIcon className="w-4 h-4" strokeWidth={2} style={{ color: config.color }} />
                                    </div>
                                    <span
                                        className="text-xs font-bold tracking-wider uppercase"
                                        style={{ color: config.color }}
                                    >
                                        {config.label}
                                    </span>
                                </div>

                                {/* Response Chips */}
                                <div className="space-y-2">
                                    {items.map((response) => {
                                        const isSelected = selectedResponse === response.id;

                                        return (
                                            <motion.button
                                                key={response.id}
                                                onClick={() => handleSelect(response.id)}
                                                disabled={selectedResponse !== null}
                                                className="w-full text-left card p-4 transition-all relative overflow-hidden"
                                                style={{
                                                    opacity: selectedResponse && !isSelected ? 0.4 : 1,
                                                    borderColor: isSelected ? config.color : 'var(--card-border)',
                                                    boxShadow: isSelected ? `0 0 0 2px ${config.color}` : 'var(--card-shadow)'
                                                }}
                                                whileHover={{ scale: 1.01 }}
                                                whileTap={{ scale: 0.99 }}
                                                aria-label={`Send response: ${response.text}`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <p
                                                        className="text-lg font-medium pr-4"
                                                        style={{
                                                            color: isSelected ? config.color : 'var(--text-primary)'
                                                        }}
                                                    >
                                                        {response.text}
                                                    </p>

                                                    <AnimatePresence>
                                                        {isSelected && (
                                                            <motion.div
                                                                initial={{ scale: 0, opacity: 0 }}
                                                                animate={{ scale: 1, opacity: 1 }}
                                                                exit={{ scale: 0, opacity: 0 }}
                                                                className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                                                                style={{ background: config.color }}
                                                            >
                                                                <Check className="w-4 h-4 text-white" strokeWidth={3} />
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>
                                                </div>
                                            </motion.button>
                                        );
                                    })}
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            )}

            {/* Custom Response */}
            <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.4 }}
                className="w-full card p-4 mt-6 transition-all"
                style={{ borderStyle: 'dashed' }}
                whileHover={{ borderColor: '#0891b2' }}
                aria-label="Type custom response"
            >
                <p className="text-base font-semibold text-center" style={{ color: '#0891b2' }}>
                    + Type Custom Response
                </p>
            </motion.button>
        </div>
    );
}

