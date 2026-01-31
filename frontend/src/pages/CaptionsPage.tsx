/**
 * Live Captions Page
 *
 * Real-time transcription display with:
 * - WebSocket streaming
 * - Microphone control
 * - Session management
 */

import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessionStore } from '../stores/sessionStore';
import { useCaptionStore } from '../stores/captionStore';
import { useConnectionStore } from '../stores/connectionStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useWebSocket, type TranscriptionMessage } from '../hooks/useWebSocket';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { CaptionDisplay } from '../components/CaptionDisplay';
import './CaptionsPage.css';

export function CaptionsPage() {
    const navigate = useNavigate();
    const { currentSession, createSession } = useSessionStore();
    const {
        captions,
        addCaption,
        setPartialCaption,
        setIsListening,
        setSessionId,
        clearCaptions,
    } = useCaptionStore();
    const { setWsStatus, setWsReconnectAttempts } = useConnectionStore();
    const { backendUrl } = useSettingsStore();

    // Handle transcription messages from WebSocket
    const handleTranscription = useCallback(
        (message: TranscriptionMessage) => {
            const caption = {
                id: message.is_partial ? 'partial' : crypto.randomUUID(),
                text: message.text,
                timestamp: new Date().toISOString(),
                speaker: 'other' as const,
                confidence: message.confidence,
                isPartial: message.is_partial,
            };

            if (message.is_partial) {
                setPartialCaption(caption);
            } else {
                addCaption(caption);
            }
        },
        [addCaption, setPartialCaption]
    );

    // WebSocket connection
    const {
        state: wsState,
        connect,
        disconnect,
        sendAudio,
        isConnected,
        reconnectAttempts,
    } = useWebSocket({
        sessionId: currentSession?.id || '',
        backendUrl,
        onTranscription: handleTranscription,
        onConnectionChange: setWsStatus,
    });

    // Audio recorder
    const {
        state: recorderState,
        start: startRecording,
        stop: stopRecording,
        error: recorderError,
    } = useAudioRecorder({
        onAudioChunk: sendAudio,
    });

    // Sync reconnect attempts
    useEffect(() => {
        setWsReconnectAttempts(reconnectAttempts);
    }, [reconnectAttempts, setWsReconnectAttempts]);

    // Start session if none exists
    useEffect(() => {
        if (!currentSession) {
            createSession().then((session) => {
                if (session) {
                    setSessionId(session.id);
                }
            });
        } else {
            setSessionId(currentSession.id);
        }
    }, [currentSession, createSession, setSessionId]);

    // Start/stop transcription
    const handleToggleListening = async () => {
        if (recorderState === 'recording') {
            stopRecording();
            disconnect();
            setIsListening(false);
        } else {
            if (!isConnected) {
                connect();
            }
            await startRecording();
            setIsListening(true);
        }
    };

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopRecording();
            disconnect();
            setIsListening(false);
        };
    }, [stopRecording, disconnect, setIsListening]);

    const isRecording = recorderState === 'recording';

    return (
        <div className="captions-page">
            <header className="captions-header">
                <h1 className="sr-only">Live Captions</h1>
                <div className="captions-session">
                    {currentSession?.title || 'Live Session'}
                </div>
                <div className="captions-count">{captions.length} captions</div>
            </header>

            <CaptionDisplay />

            <footer className="captions-controls">
                <button
                    className={`mic-button ${isRecording ? 'mic-active' : ''}`}
                    onClick={handleToggleListening}
                    aria-label={isRecording ? 'Stop listening' : 'Start listening'}
                    aria-pressed={isRecording}
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill={isRecording ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                    >
                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" y1="19" x2="12" y2="23" />
                        <line x1="8" y1="23" x2="16" y2="23" />
                    </svg>
                </button>

                <div className="captions-status" aria-live="polite">
                    {recorderError && <span className="error-text">{recorderError}</span>}
                    {!recorderError && (
                        <span>
                            {isRecording
                                ? 'Listening...'
                                : wsState === 'connecting'
                                    ? 'Connecting...'
                                    : wsState === 'reconnecting'
                                        ? 'Reconnecting...'
                                        : 'Tap microphone to start'}
                        </span>
                    )}
                </div>

                <button
                    className="btn btn-ghost btn-icon"
                    onClick={() => navigate('/suggestions')}
                    aria-label="Get response suggestions"
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        width="24"
                        height="24"
                    >
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="16" x2="12" y2="12" />
                        <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                </button>
            </footer>
        </div>
    );
}
