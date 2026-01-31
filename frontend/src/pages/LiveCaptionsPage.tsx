import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useWebSocket } from '../hooks/useWebSocket';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { useCaptionStore } from '../stores/captionStore';
import { useSessionStore } from '../stores/sessionStore';

export default function LiveCaptionsPage() {
    const { currentSession, startSession, endSession } = useSessionStore();
    const { captions, partialCaption, addCaption, updatePartial, clearCaptions } = useCaptionStore();
    const [isRecording, setIsRecording] = useState(false);

    const handleTranscription = useCallback((data: { text: string; is_partial: boolean }) => {
        if (data.is_partial) {
            updatePartial(data.text);
        } else {
            addCaption({
                id: Date.now().toString(),
                text: data.text,
                timestamp: new Date(),
            });
            updatePartial('');
        }
    }, [addCaption, updatePartial]);

    const { status, connect, disconnect, sendAudio } = useWebSocket({
        sessionId: currentSession?.id || 'default',
        onTranscription: handleTranscription,
    });

    const { startRecording, stopRecording } = useAudioRecorder({
        onAudioChunk: sendAudio,
    });

    const handleStartRecording = async () => {
        if (!currentSession) {
            startSession();
        }
        clearCaptions();
        await connect();
        await startRecording();
        setIsRecording(true);
    };

    const handleStopRecording = async () => {
        await stopRecording();
        disconnect();
        setIsRecording(false);
        endSession();
    };

    return (
        <main className="page" role="main" aria-label="Live Captions">
            <header className="page-header">
                <Link to="/" className="btn btn-icon" aria-label="Go back">
                    ←
                </Link>
                <h1 className="page-title">Live Captions</h1>
                <div className="flex items-center gap-2">
                    <span className={`status-dot ${isRecording ? 'recording' : status}`} />
                </div>
            </header>

            {/* Caption Display */}
            <div
                className="card"
                style={{ flex: 1, overflow: 'auto', marginBottom: 'var(--space-4)' }}
                aria-live="polite"
                aria-atomic="false"
            >
                {captions.length === 0 && !partialCaption && (
                    <p className="text-muted text-center">
                        Press the button below to start listening
                    </p>
                )}

                {captions.map((caption) => (
                    <p key={caption.id} className="caption-text mb-2">
                        {caption.text}
                    </p>
                ))}

                {partialCaption && (
                    <p className="caption-text text-muted" style={{ fontStyle: 'italic' }}>
                        {partialCaption}...
                    </p>
                )}
            </div>

            {/* Control Button */}
            <button
                className={`btn btn-large ${isRecording ? '' : 'btn-primary'}`}
                style={{ width: '100%', marginBottom: '80px' }}
                onClick={isRecording ? handleStopRecording : handleStartRecording}
                aria-label={isRecording ? 'Stop recording' : 'Start recording'}
            >
                {isRecording ? (
                    <>
                        <span aria-hidden="true">⏹️</span>
                        Stop Listening
                    </>
                ) : (
                    <>
                        <span aria-hidden="true">🎙️</span>
                        Start Listening
                    </>
                )}
            </button>

            {/* Live region for screen readers */}
            <div className="live-region" aria-live="polite" aria-atomic="true">
                {partialCaption || captions[captions.length - 1]?.text || ''}
            </div>

            <nav className="nav" aria-label="Main navigation">
                <Link to="/" className="nav-link">🏠 Home</Link>
                <Link to="/live" className="nav-link active">🎙️ Live</Link>
                <Link to="/history" className="nav-link">📋 History</Link>
                <Link to="/settings" className="nav-link">⚙️ Settings</Link>
            </nav>
        </main>
    );
}
