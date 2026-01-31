import { useCallback, useEffect, useRef, useState } from 'react';

export type ConnectionState =
    | 'disconnected'
    | 'connecting'
    | 'connected'
    | 'reconnecting'
    | 'error';

export interface TranscriptionMessage {
    type: 'transcription';
    text: string;
    is_partial: boolean;
    confidence: number;
    session_id: string;
}

export interface StatusMessage {
    type: 'status';
    status: string;
    session_id: string;
}

export interface ErrorMessage {
    type: 'error';
    message: string;
    session_id: string;
}

export type ServerMessage = TranscriptionMessage | StatusMessage | ErrorMessage;

export interface UseWebSocketOptions {
    sessionId: string;
    backendUrl: string;
    onTranscription?: (message: TranscriptionMessage) => void;
    onStatus?: (message: StatusMessage) => void;
    onError?: (message: ErrorMessage) => void;
    onConnectionChange?: (state: ConnectionState) => void;
    maxReconnectAttempts?: number;
    reconnectDelayMs?: number;
}

export interface UseWebSocketReturn {
    state: ConnectionState;
    connect: () => void;
    disconnect: () => void;
    sendAudio: (audioData: ArrayBuffer) => void;
    isConnected: boolean;
    reconnectAttempts: number;
}

export function useWebSocket(options: UseWebSocketOptions): UseWebSocketReturn {
    const {
        sessionId,
        backendUrl,
        onTranscription,
        onStatus,
        onError,
        onConnectionChange,
        maxReconnectAttempts = 5,
        reconnectDelayMs = 2000,
    } = options;

    const [state, setState] = useState<ConnectionState>('disconnected');
    const [reconnectAttempts, setReconnectAttempts] = useState(0);

    const wsRef = useRef<WebSocket | null>(null);
    const reconnectTimeoutRef = useRef<number | null>(null);
    const isIntentionalDisconnect = useRef(false);

    const wsUrl = `${backendUrl.replace('http', 'ws')}/ws/transcribe/${sessionId}`;

    const updateState = useCallback(
        (newState: ConnectionState) => {
            setState(newState);
            onConnectionChange?.(newState);
        },
        [onConnectionChange]
    );

    const handleMessage = useCallback(
        (event: MessageEvent) => {
            try {
                const message = JSON.parse(event.data as string) as ServerMessage;
                switch (message.type) {
                    case 'transcription':
                        onTranscription?.(message);
                        break;
                    case 'status':
                        onStatus?.(message);
                        break;
                    case 'error':
                        onError?.(message);
                        break;
                }
            } catch (e) {
                console.error('Failed to parse WebSocket message:', e);
            }
        },
        [onTranscription, onStatus, onError]
    );

    const connect = useCallback(() => {
        if (wsRef.current) {
            wsRef.current.close();
        }

        isIntentionalDisconnect.current = false;
        updateState('connecting');

        try {
            const ws = new WebSocket(wsUrl);
            ws.binaryType = 'arraybuffer';

            ws.onopen = (): void => {
                updateState('connected');
                setReconnectAttempts(0);
            };

            ws.onmessage = handleMessage;

            ws.onclose = (): void => {
                wsRef.current = null;
                if (isIntentionalDisconnect.current) {
                    updateState('disconnected');
                    return;
                }
                if (reconnectAttempts < maxReconnectAttempts) {
                    updateState('reconnecting');
                    setReconnectAttempts((prev) => prev + 1);
                    const delay = reconnectDelayMs * Math.pow(1.5, reconnectAttempts);
                    reconnectTimeoutRef.current = window.setTimeout(() => {
                        connect();
                    }, delay);
                } else {
                    updateState('error');
                }
            };

            ws.onerror = (): void => {
                // onclose will be called after this
            };

            wsRef.current = ws;
        } catch {
            updateState('error');
        }
    }, [wsUrl, handleMessage, updateState, reconnectAttempts, maxReconnectAttempts, reconnectDelayMs]);

    const disconnect = useCallback(() => {
        isIntentionalDisconnect.current = true;
        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
        }
        if (wsRef.current) {
            wsRef.current.close(1000, 'User disconnected');
            wsRef.current = null;
        }
        updateState('disconnected');
        setReconnectAttempts(0);
    }, [updateState]);

    const sendAudio = useCallback((audioData: ArrayBuffer) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(audioData);
        }
    }, []);

    useEffect(() => {
        return () => {
            disconnect();
        };
    }, [disconnect]);

    return {
        state,
        connect,
        disconnect,
        sendAudio,
        isConnected: state === 'connected',
        reconnectAttempts,
    };
}
