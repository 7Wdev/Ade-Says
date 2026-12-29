import { tikzDiagrams } from '@/generated/tikz-diagrams';

export default function TikzDiagram({ code }: { readonly code: string }) {
  const svg = tikzDiagrams[code.replace(/\r\n/g, '\n').trim()];

  if (!svg) {
    return (
      <div className="tikz-wrapper">
        <div className="tikz-error" role="alert">
          <m3e-icon aria-hidden="true" filled name="error" variant="rounded" />
          <span>Failed to load pre-rendered TikZ diagram.</span>
        </div>
      </div>
    );
  }

  const themedSvg = svg.replace(/(stroke|fill)="#000"/g, '$1="#e6e0e9"');
  return (
    <div className="tikz-wrapper">
      <div className="tikz-container" dangerouslySetInnerHTML={{ __html: themedSvg }} />
    </div>
  );
}
