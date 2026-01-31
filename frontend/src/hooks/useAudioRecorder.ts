/**
 * Audio Recorder Hook
 *
 * Captures microphone audio and emits chunks for WebSocket streaming.
 * Configured for 16kHz mono PCM as expected by backend.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export type RecorderState = 'inactive' | 'requesting' | 'recording' | 'paused' | 'error';

export interface UseAudioRecorderOptions {
    onAudioChunk: (chunk: ArrayBuffer) => void;
    chunkIntervalMs?: number;
    sampleRate?: number;
}

export interface UseAudioRecorderReturn {
    state: RecorderState;
    start: () => Promise<void>;
    stop: () => void;
    pause: () => void;
    resume: () => void;
    error: string | null;
}

/**
 * Audio recorder hook for microphone capture
 */
export function useAudioRecorder(
    options: UseAudioRecorderOptions
): UseAudioRecorderReturn {
    const { onAudioChunk, chunkIntervalMs = 500, sampleRate = 16000 } = options;

    const [state, setState] = useState<RecorderState>('inactive');
    const [error, setError] = useState<string | null>(null);

    const mediaStreamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const bufferRef = useRef<Float32Array[]>([]);
    const intervalRef = useRef<number | null>(null);

    // Flush buffer and send chunk
    const flushBuffer = useCallback(() => {
        if (bufferRef.current.length === 0) return;

        // Concatenate all buffered samples
        const totalLength = bufferRef.current.reduce((acc, arr) => acc + arr.length, 0);
        const combined = new Float32Array(totalLength);
        let offset = 0;
        for (const arr of bufferRef.current) {
            combined.set(arr, offset);
            offset += arr.length;
        }
        bufferRef.current = [];

        // Convert to 16-bit PCM
        const pcmData = new Int16Array(combined.length);
        for (let i = 0; i < combined.length; i++) {
            const s = Math.max(-1, Math.min(1, combined[i]));
            pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }

        onAudioChunk(pcmData.buffer);
    }, [onAudioChunk]);

    // Start recording
    const start = useCallback(async () => {
        try {
            setState('requesting');
            setError(null);

            // Request microphone access
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    channelCount: 1,
                    sampleRate: sampleRate,
                    echoCancellation: true,
                    noiseSuppression: true,
                },
            });

            mediaStreamRef.current = stream;

            // Create audio context
            const audioContext = new AudioContext({ sampleRate });
            audioContextRef.current = audioContext;

            // Create source from stream
            const source = audioContext.createMediaStreamSource(stream);
            sourceRef.current = source;

            // Create script processor for raw audio access
            // Note: ScriptProcessorNode is deprecated but AudioWorklet requires more setup
            const processor = audioContext.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                bufferRef.current.push(new Float32Array(inputData));
            };

            // Connect: source -> processor -> destination (required for processing)
            source.connect(processor);
            processor.connect(audioContext.destination);

            // Start interval to flush buffer
            intervalRef.current = window.setInterval(flushBuffer, chunkIntervalMs);

            setState('recording');
            console.log('Audio recording started');
        } catch (e) {
            console.error('Failed to start recording:', e);
            const message = e instanceof Error ? e.message : 'Microphone access denied';
            setError(message);
            setState('error');
        }
    }, [sampleRate, chunkIntervalMs, flushBuffer]);

    // Stop recording
    const stop = useCallback(() => {
        // Stop interval
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }

        // Flush remaining buffer
        flushBuffer();

        // Disconnect processor
        if (processorRef.current) {
            processorRef.current.disconnect();
            processorRef.current = null;
        }

        // Disconnect source
        if (sourceRef.current) {
            sourceRef.current.disconnect();
            sourceRef.current = null;
        }

        // Close audio context
        if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }

        // Stop media stream tracks
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => track.stop());
            mediaStreamRef.current = null;
        }

        bufferRef.current = [];
        setState('inactive');
        console.log('Audio recording stopped');
    }, [flushBuffer]);

    // Pause recording
    const pause = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        setState('paused');
        console.log('Audio recording paused');
    }, []);

    // Resume recording
    const resume = useCallback(() => {
        if (state === 'paused') {
            intervalRef.current = window.setInterval(flushBuffer, chunkIntervalMs);
            setState('recording');
            console.log('Audio recording resumed');
        }
    }, [state, chunkIntervalMs, flushBuffer]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (state === 'recording' || state === 'paused') {
                stop();
            }
        };
    }, [state, stop]);

    return {
        state,
        start,
        stop,
        pause,
        resume,
        error,
    };
}
