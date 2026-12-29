import '@m3e/web/card';
import '@m3e/web/chips';
import '@m3e/web/toolbar';
import { lazy, Suspense } from 'react';
import { TikzFallback } from '../diagrams/TikzFallback';
import { SandboxFallback } from '../sandbox/SandboxFallback';
import { CopyCodeButton } from './CopyCodeButton';
import { getLanguageLabel, normalizeLanguage } from './code-languages';

const AnimatedCode = lazy(() => import('./AnimatedCode'));
const InteractiveSandbox = lazy(() => import('../sandbox/InteractiveSandbox'));
const TikzDiagram = lazy(() => import('../diagrams/TikzDiagram'));

interface CodeFenceProps {
  readonly className: string;
  readonly language: string;
  readonly source: string;
}

/** A fenced block: a live demo, a diagram, or a code card with a copy button. */
export function CodeFence({ className, language, source }: CodeFenceProps) {
  const code = source.replace(/\n$/, '');

  if (language === 'html-live') {
    return (
      <Suspense fallback={<SandboxFallback code={code} />}>
        <InteractiveSandbox code={code} key={code} />
      </Suspense>
    );
  }
  if (language === 'tikz') {
    return (
      <Suspense fallback={<TikzFallback />}>
        <TikzDiagram code={code} />
      </Suspense>
    );
  }

  const label = getLanguageLabel(language);
  return (
    <m3e-card
      className="article-code-frame"
      data-language={language}
      data-code-language={normalizeLanguage(language)}
      orientation="vertical"
      variant="filled"
    >
      <m3e-toolbar aria-label={`${label} code block tools`} className="article-code-header" shape="rounded" variant="vibrant">
        <m3e-chip className="article-code-language-chip" aria-hidden="true" variant="outlined">
          <m3e-icon filled name="data_object" slot="icon" variant="rounded" />
          {label}
        </m3e-chip>
        {source && <CopyCodeButton code={source} />}
      </m3e-toolbar>
      <pre>
        <Suspense fallback={<code className={className}>{code}</code>}>
          <AnimatedCode className={className} code={code} language={language} />
        </Suspense>
      </pre>
    </m3e-card>
  );
}
