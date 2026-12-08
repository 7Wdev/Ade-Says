import { useEffect, useRef, useState } from 'react';
import { highlightCode } from '../lib/code-highlighting';
import '../styles/animated-code-block.css';

const MILLISECONDS_PER_CHARACTER = 20;
const MAX_ANIMATION_DURATION_MS = 5000;

export type AnimatedCodeBlockProps = {
  code: string;
  language: string;
  className?: string;
  duration?: number;
};

export default function AnimatedCodeBlock({
  code,
  language,
  className,
  duration = 0,
}: AnimatedCodeBlockProps) {
  const [displayedCode, setDisplayedCode] = useState('');
  const [isDone, setIsDone] = useState(false);
  const containerRef = useRef<HTMLElement>(null);
  const animationRef = useRef<number>(null);

  useEffect(() => {
    const startAnimation = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || code.length === 0) {
        setDisplayedCode(code);
        setIsDone(true);
        return;
      }

      setDisplayedCode('');
      setIsDone(false);
      let startTimestamp: number | null = null;
      const animationDuration = duration || Math.min(
        code.length * MILLISECONDS_PER_CHARACTER,
        MAX_ANIMATION_DURATION_MS,
      );

      const step = (timestamp: number) => {
        if (!startTimestamp) {
          startTimestamp = timestamp;
        }

        const progress = timestamp - startTimestamp;
        const percentage = Math.min(progress / animationDuration, 1);
        const charCount = Math.floor(percentage * code.length);
        setDisplayedCode(code.slice(0, charCount));

        if (percentage < 1) {
          animationRef.current = window.requestAnimationFrame(step);
        } else {
          setIsDone(true);
        }
      };

      animationRef.current = window.requestAnimationFrame(step);
    };

    if (typeof IntersectionObserver === 'undefined') {
      startAnimation();
      return () => {
        if (animationRef.current) {
          window.cancelAnimationFrame(animationRef.current);
        }
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          startAnimation();
          observer.disconnect();
        }
      },
      { rootMargin: '100px', threshold: 0.1 },
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
      if (animationRef.current) {
        window.cancelAnimationFrame(animationRef.current);
      }
    };
  }, [code, duration]);

  return (
    <code
      className={`${className ?? ''} animated-code-container`.trim()}
      ref={containerRef}
    >
      <span className="animated-code-sizer" aria-hidden="true">
        {highlightCode(language, code)}
      </span>
      <span className="animated-code-overlay">
        {highlightCode(language, displayedCode)}
        {!isDone && <span className="animated-code-cursor">|</span>}
      </span>
    </code>
  );
}
