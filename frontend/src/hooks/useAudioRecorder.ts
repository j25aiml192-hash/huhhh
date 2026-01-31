import { useCallback, useRef } from 'react';

interface UseAudioRecorderOptions {
    onAudioChunk: (chunk: ArrayBuffer) => void;
}

export function useAudioRecorder({ onAudioChunk }: UseAudioRecorderOptions) {
    const streamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);

    const startRecording = useCallback(async () => {
        try {
            // Request microphone access
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                },
            });

            streamRef.current = stream;

            // Create audio context
            const audioContext = new AudioContext({ sampleRate: 16000 });
            audioContextRef.current = audioContext;

            // Create source from stream
            const source = audioContext.createMediaStreamSource(stream);

            // Create script processor for raw audio access
            const processor = audioContext.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                // Convert float32 to int16
                const int16Data = float32ToInt16(inputData);
                onAudioChunk(int16Data.buffer);
            };

            // Connect nodes
            source.connect(processor);
            processor.connect(audioContext.destination);

        } catch (error) {
            console.error('Failed to start recording:', error);
            throw error;
        }
    }, [onAudioChunk]);

    const stopRecording = useCallback(async () => {
        // Disconnect processor
        if (processorRef.current) {
            processorRef.current.disconnect();
            processorRef.current = null;
        }

        // Close audio context
        if (audioContextRef.current) {
            await audioContextRef.current.close();
            audioContextRef.current = null;
        }

        // Stop all tracks
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
    }, []);

    return { startRecording, stopRecording };
}

// Convert float32 audio samples to int16
function float32ToInt16(float32Array: Float32Array): Int16Array {
    const int16Array = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
        // Clamp to [-1, 1] range and convert to int16
        const s = Math.max(-1, Math.min(1, float32Array[i]));
        int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return int16Array;
}
