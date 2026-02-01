import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'motion/react';
import { Mic, Clock, Shield, AlertTriangle } from 'lucide-react';
import { useWebSocket, TranscriptionMessage } from '@/hooks/useWebSocket';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { useSettingsStore } from '@/stores/settingsStore';
import { createSession, endSession } from '@/services/api';

interface Caption {
    id: string;
    speaker: 'a' | 'b' | 'c';
    text: string;
    timestamp: string;
    isPartial: boolean;
}

// Audio Waveform Component
function AudioWaveform({ isActive }: { isActive: boolean }) {
    const bars = 32;

    return (
        <div className="flex items-center justify-center gap-[2px] h-8">
            {Array.from({ length: bars }).map((_, i) => (
                <motion.div
                    key={i}
                    className="w-[2px] rounded-full"
                    style={{ background: isActive ? '#0891b2' : '#cbd5e1' }}
                    animate={isActive ? {
                        height: [4, Math.random() * 24 + 8, 4],
                    } : { height: 4 }}
                    transition={{
                        duration: 0.35 + Math.random() * 0.25,
                        repeat: isActive ? Infinity : 0,
                        repeatType: 'reverse',
                        delay: i * 0.015
                    }}
                />
            ))}
        </div>
    );
}

export function Listen() {
    const [isListening, setIsListening] = useState(false);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [captions, setCaptions] = useState<Caption[]>([]);
    const [error, setError] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const captionIdCounter = useRef(0);

    const backendUrl = useSettingsStore((state) => state.backendUrl);

    const handleTranscription = useCallback((message: TranscriptionMessage) => {
        const timestamp = new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });

        if (message.is_partial) {
            // Update or add partial caption
            setCaptions(prev => {
                const lastCaption = prev[prev.length - 1];
                if (lastCaption?.isPartial) {
                    return [
                        ...prev.slice(0, -1),
                        { ...lastCaption, text: message.text }
                    ];
                }
                return [
                    ...prev,
                    {
                        id: `caption-${++captionIdCounter.current}`,
                        speaker: 'a',
                        text: message.text,
                        timestamp,
                        isPartial: true
                    }
                ];
            });
        } else {
            // Finalize caption
            setCaptions(prev => {
                const lastCaption = prev[prev.length - 1];
                if (lastCaption?.isPartial) {
                    return [
                        ...prev.slice(0, -1),
                        { ...lastCaption, text: message.text, isPartial: false }
                    ];
                }
                return [
                    ...prev,
                    {
                        id: `caption-${++captionIdCounter.current}`,
                        speaker: 'a',
                        text: message.text,
                        timestamp,
                        isPartial: false
                    }
                ];
            });
        }
    }, []);

    const {
        state: wsState,
        connect,
        disconnect,
        sendAudio,
        isConnected
    } = useWebSocket({
        sessionId: sessionId || '',
        backendUrl,
        onTranscription: handleTranscription,
        onError: (msg) => setError(msg.message),
        maxReconnectAttempts: 3
    });

    const {
        state: recorderState,
        start: startRecording,
        stop: stopRecording,
        error: recorderError
    } = useAudioRecorder({
        onAudioChunk: sendAudio
    });

    // Auto-scroll to bottom when captions update
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [captions]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (isListening) {
                stopRecording();
                disconnect();
                if (sessionId) {
                    endSession(sessionId).catch(() => { });
                }
            }
        };
    }, [isListening, sessionId, stopRecording, disconnect]);

    const toggleListening = async () => {
        if (isListening) {
            // Stop listening
            stopRecording();
            disconnect();
            if (sessionId) {
                try {
                    await endSession(sessionId);
                } catch {
                    // Ignore end session errors
                }
            }
            setIsListening(false);
            setSessionId(null);
        } else {
            // Start listening
            setError(null);
            try {
                const session = await createSession('Live Transcription');
                setSessionId(session.id);
                setIsListening(true);
            } catch (e) {
                setError('Failed to create session');
            }
        }
    };

    // Connect WebSocket when session is created
    useEffect(() => {
        if (sessionId && isListening) {
            connect();
        }
    }, [sessionId, isListening, connect]);

    // Start recording when connected
    useEffect(() => {
        if (isConnected && isListening && recorderState === 'inactive') {
            startRecording().catch((e) => {
                setError(e instanceof Error ? e.message : 'Failed to start recording');
            });
        }
    }, [isConnected, isListening, recorderState, startRecording]);

    const getSpeakerStyle = (speaker: 'a' | 'b' | 'c') => {
        const styles = {
            a: { border: '#0891b2', bg: 'rgba(8, 145, 178, 0.06)' },
            b: { border: '#7c3aed', bg: 'rgba(124, 58, 237, 0.06)' },
            c: { border: '#059669', bg: 'rgba(5, 150, 105, 0.06)' }
        };
        return styles[speaker];
    };

    const currentTime = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
    });

    const displayError = error || recorderError;

    return (
        <div className="min-h-screen flex flex-col pb-24">
            {/* Header */}
            <div className="px-5 pt-6 pb-4">
                {/* Top Row - Status */}
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div
                            className="flex items-center gap-2 px-3 py-1.5 rounded-full"
                            style={{ background: 'rgba(5, 150, 105, 0.08)' }}
                        >
                            <Shield className="w-4 h-4" style={{ color: '#059669' }} />
                            <span className="text-xs font-semibold" style={{ color: '#059669' }}>Private</span>
                        </div>
                        <div className="flex items-center gap-1.5" style={{ color: 'var(--text-tertiary)' }}>
                            <Clock className="w-4 h-4" />
                            <span className="text-sm font-medium">{currentTime}</span>
                        </div>
                    </div>

                    {isListening && isConnected && (
                        <motion.div
                            className="flex items-center gap-2 px-3 py-1.5 rounded-full"
                            style={{ background: 'rgba(239, 68, 68, 0.1)' }}
                            animate={{ opacity: [1, 0.6, 1] }}
                            transition={{ repeat: Infinity, duration: 1.5 }}
                        >
                            <div className="w-2 h-2 rounded-full" style={{ background: '#ef4444' }} />
                            <span className="text-xs font-bold" style={{ color: '#ef4444' }}>LIVE</span>
                        </motion.div>
                    )}

                    {wsState === 'connecting' && (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: 'rgba(234, 179, 8, 0.1)' }}>
                            <span className="text-xs font-bold" style={{ color: '#eab308' }}>Connecting...</span>
                        </div>
                    )}
                </div>

                {/* Title */}
                <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                    Live Captions
                </h1>
            </div>

            {/* Error Banner */}
            {displayError && (
                <div className="mx-5 mb-4 p-3 rounded-lg flex items-center gap-2" style={{ background: 'rgba(220, 38, 38, 0.1)' }}>
                    <AlertTriangle className="w-4 h-4" style={{ color: '#dc2626' }} />
                    <span className="text-sm" style={{ color: '#dc2626' }}>{displayError}</span>
                </div>
            )}

            {/* Caption Stream */}
            <div
                ref={scrollRef}
                className="flex-1 px-5 py-4 overflow-y-auto"
            >
                {captions.length === 0 && !isListening && (
                    <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
                        <p className="text-lg">Tap the button below to start listening</p>
                    </div>
                )}

                {captions.length === 0 && isListening && (
                    <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
                        <p className="text-lg">Listening for speech...</p>
                    </div>
                )}

                <div className="space-y-3">
                    {captions.map((caption, index) => {
                        const prevSpeaker = index > 0 ? captions[index - 1].speaker : null;
                        const isNewSpeaker = caption.speaker !== prevSpeaker;
                        const style = getSpeakerStyle(caption.speaker);

                        return (
                            <motion.div
                                key={caption.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: caption.isPartial ? 0.7 : 1, y: 0 }}
                                transition={{ duration: 0.3 }}
                                className={`${isNewSpeaker ? 'mt-4' : ''}`}
                            >
                                <div
                                    className="rounded-xl p-4"
                                    style={{
                                        background: style.bg,
                                        borderLeft: `3px solid ${style.border}`
                                    }}
                                >
                                    {isNewSpeaker && (
                                        <div className="flex items-center gap-2 mb-2">
                                            <div
                                                className="w-1.5 h-1.5 rounded-full"
                                                style={{ background: 'var(--text-muted)' }}
                                            />
                                            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                                                {caption.timestamp}
                                            </span>
                                        </div>
                                    )}

                                    <p
                                        style={{
                                            color: 'var(--text-primary)',
                                            fontSize: '18px',
                                            lineHeight: '1.65',
                                            fontWeight: 400,
                                            fontStyle: caption.isPartial ? 'italic' : 'normal'
                                        }}
                                    >
                                        {caption.text}
                                    </p>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            </div>

            {/* Floating Mic Control */}
            <div className="fixed bottom-28 left-0 right-0 px-5">
                <div className="max-w-lg mx-auto">
                    <motion.button
                        onClick={toggleListening}
                        className="w-full card-lg p-4 flex items-center justify-between"
                        style={{
                            background: 'var(--card-bg)',
                            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)'
                        }}
                        whileTap={{ scale: 0.98 }}
                        aria-label={isListening ? 'Stop listening' : 'Start listening'}
                        disabled={wsState === 'connecting'}
                    >
                        {/* Waveform */}
                        <div className="flex-1">
                            <AudioWaveform isActive={isListening && isConnected} />
                        </div>

                        {/* Mic Button */}
                        <div
                            className="w-14 h-14 rounded-full flex items-center justify-center ml-4"
                            style={{
                                background: isListening
                                    ? 'linear-gradient(135deg, #0891b2, #0d9488)'
                                    : 'var(--bg-muted)',
                                boxShadow: isListening ? '0 4px 16px rgba(8, 145, 178, 0.3)' : 'none'
                            }}
                        >
                            <Mic
                                className="w-6 h-6"
                                strokeWidth={2}
                                style={{ color: isListening ? '#ffffff' : 'var(--text-tertiary)' }}
                            />
                        </div>
                    </motion.button>

                    <p
                        className="text-center mt-3 text-sm font-medium"
                        style={{ color: isListening ? '#0891b2' : 'var(--text-tertiary)' }}
                    >
                        {isListening ? 'Tap to stop' : 'Tap to start'}
                    </p>
                </div>
            </div>
        </div>
    );
}

