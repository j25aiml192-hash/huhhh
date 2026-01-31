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

    const flushBuffer = useCallback(() => {
        if (bufferRef.current.length === 0) return;
        const totalLength = bufferRef.current.reduce((acc, arr) => acc + arr.length, 0);
        const combined = new Float32Array(totalLength);
        let offset = 0;
        for (const arr of bufferRef.current) {
            combined.set(arr, offset);
            offset += arr.length;
        }
        bufferRef.current = [];

        const pcmData = new Int16Array(combined.length);
        for (let i = 0; i < combined.length; i++) {
            const s = Math.max(-1, Math.min(1, combined[i]));
            pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        onAudioChunk(pcmData.buffer);
    }, [onAudioChunk]);

    const start = useCallback(async () => {
        try {
            setState('requesting');
            setError(null);

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    channelCount: 1,
                    sampleRate: sampleRate,
                    echoCancellation: true,
                    noiseSuppression: true,
                },
            });

            mediaStreamRef.current = stream;
            const audioContext = new AudioContext({ sampleRate });
            audioContextRef.current = audioContext;

            const source = audioContext.createMediaStreamSource(stream);
            sourceRef.current = source;

            const processor = audioContext.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e: AudioProcessingEvent): void => {
                const inputData = e.inputBuffer.getChannelData(0);
                bufferRef.current.push(new Float32Array(inputData));
            };

            source.connect(processor);
            processor.connect(audioContext.destination);

            intervalRef.current = window.setInterval(flushBuffer, chunkIntervalMs);
            setState('recording');
        } catch (e) {
            const message = e instanceof Error ? e.message : 'Microphone access denied';
            setError(message);
            setState('error');
        }
    }, [sampleRate, chunkIntervalMs, flushBuffer]);

    const stop = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        flushBuffer();
        if (processorRef.current) {
            processorRef.current.disconnect();
            processorRef.current = null;
        }
        if (sourceRef.current) {
            sourceRef.current.disconnect();
            sourceRef.current = null;
        }
        if (audioContextRef.current) {
            void audioContextRef.current.close();
            audioContextRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => track.stop());
            mediaStreamRef.current = null;
        }
        bufferRef.current = [];
        setState('inactive');
    }, [flushBuffer]);

    const pause = useCallback(() => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
        setState('paused');
    }, []);

    const resume = useCallback(() => {
        if (state === 'paused') {
            intervalRef.current = window.setInterval(flushBuffer, chunkIntervalMs);
            setState('recording');
        }
    }, [state, chunkIntervalMs, flushBuffer]);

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
