import { useState } from 'react';
import { Gamepad2 } from 'lucide-react';

interface GameImageProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
}

export function GameImage({ src, alt, title, className = '' }: GameImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-emerald-950/50 text-slate-300 p-4 ${className}`}
      >
        <Gamepad2 className="w-9 h-9 text-emerald-400 mb-2" aria-hidden="true" />
        <span className="font-display text-sm font-semibold text-slate-200 text-center">
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
