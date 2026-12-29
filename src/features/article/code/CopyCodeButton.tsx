import { useState } from 'react';
import { showError, showMessage } from '@/lib/client/snackbar';
import { useTimeouts } from '@/lib/client/useTimeouts';

const COPIED_MS = 2000;

export function CopyCodeButton({ code }: { readonly code: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const schedule = useTimeouts();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setIsCopied(true);
      showMessage('Code copied', COPIED_MS);
      schedule(() => setIsCopied(false), COPIED_MS);
    } catch {
      showError('Could not copy the code');
    }
  };

  return (
    <m3e-icon-button
      className={`article-code-copy-btn ${isCopied ? 'is-copied' : ''}`}
      onClick={copy}
      aria-label={isCopied ? 'Code copied' : 'Copy code'}
      size="extra-small"
      variant="tonal"
    >
      <m3e-icon aria-hidden="true" filled name={isCopied ? 'check' : 'content_copy'} variant="rounded" />
    </m3e-icon-button>
  );
}
