import '@m3e/web/loading-indicator';
import type { CSSProperties, ReactNode, Ref } from 'react';

interface SandboxShellProps {
  readonly children?: ReactNode;
  readonly isDiagram: boolean;
  readonly isLoading: boolean;
  readonly isPlain: boolean;
  readonly ref?: Ref<HTMLDivElement>;
  readonly style?: CSSProperties;
}

export function SandboxShell({ children, isDiagram, isLoading, isPlain, ref, style }: SandboxShellProps) {
  return (
    <div
      ref={ref}
      className={`sandbox-wrapper${isPlain ? ' sandbox-wrapper-no-chrome' : ''}${isDiagram ? ' sandbox-wrapper-diagram' : ''}`}
      style={style}
    >
      {isLoading && (
        <div
          className={`sandbox-loading${isPlain ? ' sandbox-loading-no-chrome' : ''}`}
          style={style}
          role="status"
          aria-live="polite"
        >
          <m3e-loading-indicator variant="contained" aria-label="Loading interactive demo" />
          <span>Preparing sandbox…</span>
        </div>
      )}
      {children}
    </div>
  );
}
