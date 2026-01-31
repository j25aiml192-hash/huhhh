import React, { useEffect, useRef } from 'react';
import { useCaptionStore, type Caption } from '../stores/captionStore';
import { useSettingsStore } from '../stores/settingsStore';
import './CaptionDisplay.css';

export function CaptionDisplay(): React.ReactElement {
    const { captions, partialCaption, isListening } = useCaptionStore();
    const { autoScroll, showConfidence } = useSettingsStore();

    const latestRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (autoScroll && latestRef.current) {
            latestRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
    }, [captions, partialCaption, autoScroll]);

    if (captions.length === 0 && !partialCaption) {
        return (
            <div className="caption-display caption-empty">
                <p className="caption-placeholder">
                    {isListening ? 'Listening for speech...' : 'Start a session to see live captions'}
                </p>
            </div>
        );
    }

    return (
        <div className="caption-display" role="log" aria-live="polite">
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

function CaptionLine({ caption, showConfidence, isLatest }: CaptionLineProps): React.ReactElement {
    const { text, speaker, confidence, isPartial, timestamp } = caption;
    const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return (
        <div className={`caption-line ${isPartial ? 'caption-partial' : ''} ${isLatest ? 'caption-new' : ''}`} data-speaker={speaker}>
            <span className="caption-time">{time}</span>
            <span className="caption-text">{text}</span>
            {showConfidence && !isPartial && (
                <span className="caption-confidence">{Math.round(confidence * 100)}%</span>
            )}
            {isPartial && <span className="caption-typing">...</span>}
        </div>
    );
}
