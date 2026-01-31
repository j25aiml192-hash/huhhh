import { useCallback, useRef, useState } from 'react';
import { useSettingsStore } from '../stores/settingsStore';
import { useConnectionStore } from '../stores/connectionStore';

interface UseWebSocketOptions {
    sessionId: string;
    onTranscription?: (data: { text: string; is_partial: boolean; confidence: number }) => void;
    onError?: (error: string) => void;
}

export function useWebSocket({ sessionId, onTranscription, onError }: UseWebSocketOptions) {
    const { backendUrl } = useSettingsStore();
    const { setWsStatus } = useConnectionStore();
    const socketRef = useRef<WebSocket | null>(null);
    const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');

    const connect = useCallback(async () => {
        if (socketRef.current?.readyState === WebSocket.OPEN) {
            return;
        }

        setStatus('connecting');
        setWsStatus('connecting');

        const wsUrl = backendUrl.replace('https://', 'wss://').replace('http://', 'ws://');
        const ws = new WebSocket(`${wsUrl}/ws/transcribe/${sessionId}`);

        ws.onopen = () => {
            setStatus('connected');
            setWsStatus('connected');
        };

        ws.onclose = () => {
            setStatus('disconnected');
            setWsStatus('disconnected');
        };

        ws.onerror = () => {
            onError?.('WebSocket connection failed');
            setStatus('disconnected');
            setWsStatus('disconnected');
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === 'transcription') {
                    onTranscription?.({
                        text: data.text,
                        is_partial: data.is_partial,
                        confidence: data.confidence,
                    });
                } else if (data.type === 'error') {
                    onError?.(data.message);
                }
            } catch (e) {
                console.error('Failed to parse WebSocket message:', e);
            }
        };

        socketRef.current = ws;
    }, [backendUrl, sessionId, onTranscription, onError, setWsStatus]);

    const disconnect = useCallback(() => {
        if (socketRef.current) {
            socketRef.current.close();
            socketRef.current = null;
        }
        setStatus('disconnected');
        setWsStatus('disconnected');
    }, [setWsStatus]);

    const sendAudio = useCallback((chunk: ArrayBuffer) => {
        if (socketRef.current?.readyState === WebSocket.OPEN) {
            socketRef.current.send(chunk);
        }
    }, []);

    return { status, connect, disconnect, sendAudio };
}
