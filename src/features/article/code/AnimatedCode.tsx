import { useEffect, useRef, useState } from 'react';
import { REDUCED_MOTION } from '@/lib/client/media-queries';
import { whenNear } from '@/lib/client/observe';
import { highlightCode } from './highlight-code';
import './animated-code.css';

const MS_PER_CHARACTER = 20;
const MAX_DURATION_MS = 5000;

interface AnimatedCodeProps {
  readonly className: string;
  readonly code: string;
  readonly language: string;
}

/** Types the code out once it scrolls into view. */
export default function AnimatedCode({ className, code, language }: AnimatedCodeProps) {
  const codeRef = useRef<HTMLElement>(null);
  const [length, setLength] = useState(0);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    const element = codeRef.current;
    if (!element) return;

    let frame = 0;
    const type = () => {
      const duration = Math.min(code.length * MS_PER_CHARACTER, MAX_DURATION_MS);
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(Math.max(0, now - start) / duration, 1);
        setLength(Math.floor(progress * code.length));
        if (progress < 1) frame = window.requestAnimationFrame(step);
        else setIsDone(true);
      };
      frame = window.requestAnimationFrame(step);
    };

    const stopWaiting = whenNear(element, () => {
      if (code && !window.matchMedia(REDUCED_MOTION).matches) {
        type();
        return;
      }
      setLength(code.length);
      setIsDone(true);
    }, { rootMargin: '100px', threshold: 0.1 });

    return () => {
      stopWaiting();
      window.cancelAnimationFrame(frame);
    };
  }, [code]);

  return (
    <code className={`${className} animated-code-container`} ref={codeRef}>
      <span className="animated-code-sizer" aria-hidden="true">
        {highlightCode(language, code)}
      </span>
      <span className="animated-code-overlay">
        {highlightCode(language, code.slice(0, length))}
        {!isDone && <span className="animated-code-cursor">|</span>}
      </span>
    </code>
  );
}
