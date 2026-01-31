/**
 * Caption Display Component
 *
 * Scrolling display of live transcription with:
 * - Partial (in-progress) text styling
 * - Auto-scroll to latest
 * - Accessible announcements
 */

import { useEffect, useRef } from 'react';
import { useCaptionStore, type Caption } from '../stores/captionStore';
import { useSettingsStore } from '../stores/settingsStore';
import './CaptionDisplay.css';

export function CaptionDisplay() {
    const { captions, partialCaption, isListening } = useCaptionStore();
    const { autoScroll, showConfidence } = useSettingsStore();

    const containerRef = useRef<HTMLDivElement>(null);
    const latestRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to latest caption
    useEffect(() => {
        if (autoScroll && latestRef.current) {
            latestRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
    }, [captions, partialCaption, autoScroll]);

    // Empty state
    if (captions.length === 0 && !partialCaption) {
        return (
            <div className="caption-display caption-empty" aria-label="No captions yet">
                <p className="caption-placeholder">
                    {isListening
                        ? 'Listening for speech...'
                        : 'Start a session to see live captions'}
                </p>
            </div>
        );
    }

    return (
        <div
            className="caption-display"
            ref={containerRef}
            role="log"
            aria-live="polite"
            aria-label="Live captions"
        >
            {captions.map((caption, index) => (
                <CaptionLine
                    key={caption.id}
                    caption={caption}
                    showConfidence={showConfidence}
                    isLatest={index === captions.length - 1 && !partialCaption}
                />
            ))}

            {partialCaption && (
                <CaptionLine
                    key="partial"
                    caption={partialCaption}
                    showConfidence={showConfidence}
                    isLatest={true}
                />
            )}

            <div ref={latestRef} />
        </div>
    );
}

interface CaptionLineProps {
    caption: Caption;
    showConfidence: boolean;
    isLatest: boolean;
}

function CaptionLine({ caption, showConfidence, isLatest }: CaptionLineProps) {
    const { text, speaker, confidence, isPartial, timestamp } = caption;

    // Format time
    const time = new Date(timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
    });

    return (
        <div
            className={`caption-line ${isPartial ? 'caption-partial' : ''} ${isLatest ? 'caption-new' : ''
                }`}
            data-speaker={speaker}
        >
            <span className="caption-time" aria-hidden="true">
                {time}
            </span>
            <span className="caption-text">{text}</span>
            {showConfidence && !isPartial && (
                <span className="caption-confidence" aria-label={`${Math.round(confidence * 100)}% confidence`}>
                    {Math.round(confidence * 100)}%
                </span>
            )}
            {isPartial && (
                <span className="caption-typing" aria-label="Still transcribing">
                    ...
                </span>
            )}
        </div>
    );
}
