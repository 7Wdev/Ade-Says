const MIN_HEIGHT = 260;
const MAX_HEIGHT = 760;

export const DEFAULT_SANDBOX_HEIGHT = 320;

/** Reads the options that a demo sets in HTML comments, such as `<!-- sandbox-height: 400 -->`. */
export function readSandboxOptions(code: string) {
  const height = Number(/<!--\s*sandbox-height:\s*(\d+)\s*-->/i.exec(code)?.[1] ?? 0);
  return {
    height: height > 0 ? Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, height)) : undefined,
    isDiagram: /<!--\s*sandbox-type:\s*diagram\s*-->/i.test(code),
    isPlain: /<!--\s*sandbox-chrome:\s*none\s*-->/i.test(code),
  };
}
