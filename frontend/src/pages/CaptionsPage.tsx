import React, { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessionStore } from '../stores/sessionStore';
import { useCaptionStore } from '../stores/captionStore';
import { useConnectionStore } from '../stores/connectionStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useWebSocket, type TranscriptionMessage } from '../hooks/useWebSocket';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { CaptionDisplay } from '../components/CaptionDisplay';
import './CaptionsPage.css';

export function CaptionsPage(): React.ReactElement {
    const navigate = useNavigate();
    const { currentSession, createSession } = useSessionStore();
    const { captions, addCaption, setPartialCaption, setIsListening, setSessionId } = useCaptionStore();
    const { setWsStatus, setWsReconnectAttempts } = useConnectionStore();
    const { backendUrl } = useSettingsStore();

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

    const {
        state: recorderState,
        start: startRecording,
        stop: stopRecording,
        error: recorderError,
    } = useAudioRecorder({ onAudioChunk: sendAudio });

    useEffect(() => {
        setWsReconnectAttempts(reconnectAttempts);
    }, [reconnectAttempts, setWsReconnectAttempts]);

    useEffect(() => {
        if (!currentSession) {
            void createSession().then((session) => {
                if (session) setSessionId(session.id);
            });
        } else {
            setSessionId(currentSession.id);
        }
    }, [currentSession, createSession, setSessionId]);

    const handleToggleListening = async (): Promise<void> => {
        if (recorderState === 'recording') {
            stopRecording();
            disconnect();
            setIsListening(false);
        } else {
            if (!isConnected) connect();
            await startRecording();
            setIsListening(true);
        }
    };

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
                <div className="captions-session">{currentSession?.title || 'Live Session'}</div>
                <div className="captions-count">{captions.length} captions</div>
            </header>
            <CaptionDisplay />
            <footer className="captions-controls">
                <button
                    className={`mic-button ${isRecording ? 'mic-active' : ''}`}
                    onClick={() => void handleToggleListening()}
                >
                    🎤
                </button>
                <div className="captions-status">
                    {recorderError || (isRecording ? 'Listening...' : wsState === 'connecting' ? 'Connecting...' : 'Tap mic to start')}
                </div>
                <button className="btn btn-ghost" onClick={() => navigate('/suggestions')}>
                    💡
                </button>
            </footer>
        </div>
    );
}
