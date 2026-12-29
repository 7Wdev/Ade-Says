import { DEFAULT_SANDBOX_HEIGHT, readSandboxOptions } from './sandbox-options';
import { SandboxShell } from './SandboxShell';

export function SandboxFallback({ code }: { readonly code: string }) {
  const { height = DEFAULT_SANDBOX_HEIGHT, ...options } = readSandboxOptions(code);
  return <SandboxShell {...options} isLoading style={{ height: `${height}px`, minHeight: `${height}px` }} />;
}
