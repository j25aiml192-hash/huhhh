/**
 * WebSocket Hook for Real-time Transcription
 *
 * Handles connection lifecycle, reconnection, and message parsing.
 * Designed for reliability under network instability.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

// Connection states
export type ConnectionState =
    | 'disconnected'
    | 'connecting'
    | 'connected'
    | 'reconnecting'
    | 'error';

// Message types from backend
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

// Hook options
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

// Hook return type
export interface UseWebSocketReturn {
    state: ConnectionState;
    connect: () => void;
    disconnect: () => void;
    sendAudio: (audioData: ArrayBuffer) => void;
    isConnected: boolean;
    reconnectAttempts: number;
}

/**
 * WebSocket hook for real-time transcription
 */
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

    // Build WebSocket URL
    const wsUrl = `${backendUrl.replace('http', 'ws')}/ws/transcribe/${sessionId}`;

    // Update state and notify
    const updateState = useCallback(
        (newState: ConnectionState) => {
            setState(newState);
            onConnectionChange?.(newState);
        },
        [onConnectionChange]
    );

    // Handle incoming messages
    const handleMessage = useCallback(
        (event: MessageEvent) => {
            try {
                const message = JSON.parse(event.data) as ServerMessage;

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
                    default:
                        console.warn('Unknown message type:', message);
                }
            } catch (e) {
                console.error('Failed to parse WebSocket message:', e);
            }
        },
        [onTranscription, onStatus, onError]
    );

    // Connect to WebSocket
    const connect = useCallback(() => {
        // Cleanup existing connection
        if (wsRef.current) {
            wsRef.current.close();
        }

        isIntentionalDisconnect.current = false;
        updateState('connecting');

        try {
            const ws = new WebSocket(wsUrl);
            ws.binaryType = 'arraybuffer';

            ws.onopen = () => {
                console.log('WebSocket connected');
                updateState('connected');
                setReconnectAttempts(0);
            };

            ws.onmessage = handleMessage;

            ws.onclose = (event) => {
                console.log('WebSocket closed:', event.code, event.reason);
                wsRef.current = null;

                // Don't reconnect if intentional
                if (isIntentionalDisconnect.current) {
                    updateState('disconnected');
                    return;
                }

                // Attempt reconnect
                if (reconnectAttempts < maxReconnectAttempts) {
                    updateState('reconnecting');
                    setReconnectAttempts((prev) => prev + 1);

                    const delay = reconnectDelayMs * Math.pow(1.5, reconnectAttempts);
                    console.log(`Reconnecting in ${delay}ms (attempt ${reconnectAttempts + 1})`);

                    reconnectTimeoutRef.current = window.setTimeout(() => {
                        connect();
                    }, delay);
                } else {
                    updateState('error');
                    console.error('Max reconnect attempts reached');
                }
            };

            ws.onerror = (error) => {
                console.error('WebSocket error:', error);
                // onclose will be called after this
            };

            wsRef.current = ws;
        } catch (e) {
            console.error('Failed to create WebSocket:', e);
            updateState('error');
        }
    }, [
        wsUrl,
        handleMessage,
        updateState,
        reconnectAttempts,
        maxReconnectAttempts,
        reconnectDelayMs,
    ]);

    // Disconnect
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

    // Send audio data
    const sendAudio = useCallback((audioData: ArrayBuffer) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(audioData);
        }
    }, []);

    // Cleanup on unmount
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
