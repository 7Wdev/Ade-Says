import { useEffect, useMemo, useRef, useState } from 'react';
import { createSandboxDocument } from './sandbox-document';
import { sendSandboxFont } from './sandbox-font';
import { readSandboxOptions } from './sandbox-options';
import { SandboxShell } from './SandboxShell';
import { useSandboxHeight } from './useSandboxHeight';

export default function InteractiveSandbox({ code }: { readonly code: string }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const measuredHeight = useSandboxHeight(wrapperRef, frameRef);
  const { height: declaredHeight, isDiagram, isPlain } = useMemo(() => readSandboxOptions(code), [code]);
  const srcDoc = useMemo(() => createSandboxDocument(code, isDiagram), [code, isDiagram]);
  const height = measuredHeight ?? declaredHeight;
  const style = height ? { height: `${height}px`, minHeight: `${height}px` } : undefined;

  useEffect(() => {
    const answerFontRequest = ({ data, source }: MessageEvent) => {
      const frame = frameRef.current?.contentWindow;
      if (!frame || source !== frame || data?.type !== 'interactive-sandbox:request-font') return;
      window.removeEventListener('message', answerFontRequest);
      void sendSandboxFont(frame);
    };
    window.addEventListener('message', answerFontRequest);
    return () => window.removeEventListener('message', answerFontRequest);
  }, []);

  const handleLoad = () => {
    setIsLoaded(true);
    const frame = frameRef.current?.contentWindow;
    if (frame) void sendSandboxFont(frame);
  };

  return (
    <SandboxShell isDiagram={isDiagram} isLoading={!isLoaded} isPlain={isPlain} ref={wrapperRef} style={style}>
      <iframe
        ref={frameRef}
        className={`interactive-sandbox ${isLoaded ? 'sandbox-ready' : ''}${isPlain ? ' sandbox-no-chrome' : ''}`}
        loading="lazy"
        sandbox="allow-scripts"
        srcDoc={srcDoc}
        style={{ ...style, overflow: 'hidden' }}
        aria-label={isDiagram ? 'Article diagram' : 'Interactive code sandbox'}
        onLoad={handleLoad}
      />
    </SandboxShell>
  );
}
