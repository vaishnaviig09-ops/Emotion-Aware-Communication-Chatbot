import {
  AlertCircle,
  CloudRain,
  Compass,
  Flame,
  Gauge,
  HelpCircle,
  Minus,
  Sun,
} from 'lucide-react';
import type { EmotionLabel } from '../types/emosense';

export function EmoSenseMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="8" fill="#0F766E" />
      <path
        d="M5.5 14.5C7.8 9.2 10.6 9.2 14 14.5C17.4 19.8 20.2 19.8 22.5 14.5"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M7.5 14.5C9.4 11.4 11.6 11.4 14 14.5C16.4 17.6 18.6 17.6 20.5 14.5"
        stroke="#99F6E4"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EmotionIcon({
  emotion,
  className = 'h-3.5 w-3.5',
}: {
  emotion: EmotionLabel;
  className?: string;
}) {
  switch (emotion) {
    case 'Happiness':
      return <Sun className={className} aria-hidden="true" />;
    case 'Sadness':
      return <CloudRain className={className} aria-hidden="true" />;
    case 'Anger':
      return <Flame className={className} aria-hidden="true" />;
    case 'Frustration':
      return <AlertCircle className={className} aria-hidden="true" />;
    case 'Confusion':
      return <HelpCircle className={className} aria-hidden="true" />;
    case 'Stress':
      return <Gauge className={className} aria-hidden="true" />;
    case 'Fear':
      return <Compass className={className} aria-hidden="true" />;
    case 'Neutral':
    default:
      return <Minus className={className} aria-hidden="true" />;
  }
}
