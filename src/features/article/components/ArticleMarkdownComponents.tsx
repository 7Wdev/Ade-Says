import {
  Children,
  cloneElement,
  createElement,
  isValidElement,
  lazy,
  Suspense,
  type CSSProperties,
  type HTMLAttributes,
  type ImgHTMLAttributes,
  type ReactElement,
  type ReactNode,
  useState,
} from 'react';
import type { Components } from 'react-markdown';
import '@m3e/web/card';
import '@m3e/web/chips';
import '@m3e/web/divider';
import '@m3e/web/toolbar';
import { M3eSnackbar } from '@m3e/web/snackbar';

import { isNarrationWordToken, splitNarrationTextTokens } from '../lib/narration';
import { getLanguageLabel, normalizeCodeLanguage } from '../lib/code-highlighting';

const TikZRenderer = lazy(() => import('./TikZRenderer'));
const InteractiveSandbox = lazy(() => import('./InteractiveSandbox'));
const AnimatedCodeBlock = lazy(() => import('./AnimatedCodeBlock'));
const hexColorPattern = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;
export type NarrationRenderState = {
  enabled: boolean;
};

type NarratedElementProps = HTMLAttributes<HTMLElement> & {
  children?: ReactNode;
  node?: unknown;
};

type MarkdownImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  'data-webp-src'?: string;
  node?: unknown;
};

type NarratedTagName = 'p' | 'li' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'blockquote';

function getDeclaredSandboxHeight(code: string) {
  const match = /<!--\s*sandbox-height:\s*(\d+)\s*-->/i.exec(code);
  const parsedHeight = match ? Number(match[1]) : 0;

  if (!Number.isFinite(parsedHeight) || parsedHeight <= 0) {
    return 320;
  }

  return Math.min(760, Math.max(260, parsedHeight));
}

function TikzFallback() {
  return (
    <div className="tikz-wrapper">
      <div className="tikz-loading" role="status" aria-live="polite">
        <m3e-loading-indicator variant="contained" aria-label="Loading article block" />
        <span>Loading block</span>
      </div>
    </div>
  );
}

function SandboxFallback({ code }: { code: string }) {
  const resolvedHeight = getDeclaredSandboxHeight(code);
  const sandboxStyle: CSSProperties = {
    height: `${resolvedHeight}px`,
    minHeight: `${resolvedHeight}px`,
  };
  const sandboxChromeNone = new RegExp(String.raw`<!--\s*sandbox-chrome:\s*none\s*-->`, 'i').test(code);
  const sandboxDiagram = new RegExp(String.raw`<!--\s*sandbox-type:\s*diagram\s*-->`, 'i').test(code);

  return (
    <div
      className={`sandbox-wrapper${sandboxChromeNone ? ' sandbox-wrapper-no-chrome' : ''}${sandboxDiagram ? ' sandbox-wrapper-diagram' : ''}`}
      style={sandboxStyle}
    >
      <div
        className={`sandbox-loading${sandboxChromeNone ? ' sandbox-loading-no-chrome' : ''}`}
        style={sandboxStyle}
        role="status"
        aria-live="polite"
      >
        <m3e-loading-indicator variant="contained" aria-label="Loading interactive demo" />
        <span>Preparing sandbox...</span>
      </div>
    </div>
  );
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      M3eSnackbar.open('Code copied', { duration: 2000 });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      M3eSnackbar.open('Could not copy the code', true, { duration: 3600 });
    }
  };

  return (
    <m3e-icon-button
      className={`article-code-copy-btn ${copied ? 'is-copied' : ''}`}
      onClick={handleCopy}
      aria-label={copied ? 'Code copied' : 'Copy code'}
      size="extra-small"
      variant="tonal"
    >
      <m3e-icon
        aria-hidden="true"
        filled
        name={copied ? 'check' : 'content_copy'}
        variant="rounded"
      />
    </m3e-icon-button>
  );
}

function wrapNarrationText(text: string) {
  return splitNarrationTextTokens(text).map((token, tokenIndex) => {
    if (!isNarrationWordToken(token)) {
      return token;
    }

    return (
      <span
        className="narration-word"
        key={tokenIndex}
      >
        {token}
      </span>
    );
  });
}

function shouldSkipNarrationWrap(element: ReactElement) {
  return (
    element.type === 'code' ||
    element.type === 'pre' ||
    element.type === markdownComponents.code ||
    element.type === markdownComponents.pre
  );
}

function wrapNarrationNode(node: ReactNode, narration: NarrationRenderState): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === 'string') {
      return wrapNarrationText(child);
    }

    if (!isValidElement(child) || shouldSkipNarrationWrap(child)) {
      return child;
    }

    const childProps = child.props as { children?: ReactNode };

    if (!childProps.children) {
      return child;
    }

    return cloneElement(child as ReactElement<{ children?: ReactNode }>, {
      children: wrapNarrationNode(childProps.children, narration),
    });
  });
}

function createNarratedElement(tagName: NarratedTagName, narration: NarrationRenderState) {
  return function NarratedElement(props: NarratedElementProps) {
    const { children, node, ...rest } = props;

    void node;

    return createElement(tagName, rest, wrapNarrationNode(children, narration));
  };
}

function getLanguageFromClassName(className: unknown) {
  const value = Array.isArray(className) ? className.join(' ') : String(className ?? '');
  const match = /(?:^|\s)language-([^\s]+)/.exec(value);

  return match ? match[1] : '';
}

function MarkdownImage({ alt = '', 'data-webp-src': webpSrc, node, ...props }: MarkdownImageProps) {
  void node;

  const image = (
    <img
      {...props}
      alt={alt}
      decoding={props.decoding ?? 'async'}
      loading={props.loading ?? 'lazy'}
    />
  );

  return webpSrc ? (
    <picture>
      <source srcSet={webpSrc} type="image/webp" />
      {image}
    </picture>
  ) : image;
}

export const markdownComponents = {
  img: MarkdownImage,
  hr({ node, ...props }) {
    void node;

    return <m3e-divider {...props} className="article-divider" />;
  },
  code({ className, children, node, ...props }) {
    void node;

    const language = getLanguageFromClassName(className);
    const codeString = String(children).replace(/\n$/, '');
    const isBlock = Boolean((node?.position && codeString.includes('\n')) || language);

    if (language === 'tikz') {
      return (
        <Suspense fallback={<TikzFallback />}>
          <TikZRenderer content={codeString} />
        </Suspense>
      );
    }

    if (language === 'html-live') {
      return (
        <Suspense fallback={<SandboxFallback code={codeString} />}>
          <InteractiveSandbox code={codeString} />
        </Suspense>
      );
    }

    if (isBlock && language) {
      return (
        <Suspense fallback={<code className={className} {...props}>{codeString}</code>}>
          <AnimatedCodeBlock
            code={codeString}
            language={language}
            className={className}
          />
        </Suspense>
      );
    }

    if (!isBlock && hexColorPattern.test(codeString.trim())) {
      const color = codeString.trim().toUpperCase();

      return (
        <span className="article-hex-chip">
          <span className="article-hex-chip-code">{color}</span>
          <span
            aria-hidden="true"
            className="article-hex-chip-swatch"
            style={{ backgroundColor: color }}
          />
        </span>
      );
    }

    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  pre({ children, node, ...props }) {
    if (
      node &&
      node.children &&
      node.children.length === 1 &&
      node.children[0].type === 'element' &&
      node.children[0].tagName === 'code'
    ) {
      const codeNode = node.children[0];
      if (codeNode.properties && codeNode.properties.className) {
        const language = getLanguageFromClassName(codeNode.properties.className);
        if (language === 'html-live' || language === 'tikz') {
          return <>{children}</>;
        }

        if (language) {
          const normalizedLanguage = normalizeCodeLanguage(language);
          let rawCode = '';
          if (isValidElement(children)) {
            const childProps = (children as ReactElement<{ children?: unknown }>).props;
            if (typeof childProps.children === 'string') {
              rawCode = childProps.children;
            }
          }

          return (
            <m3e-card
              className="article-code-frame"
              data-language={language}
              data-code-language={normalizedLanguage}
              orientation="vertical"
              variant="filled"
            >
              <m3e-toolbar
                aria-label={`${getLanguageLabel(language)} code block tools`}
                className="article-code-header"
                shape="rounded"
                variant="vibrant"
              >
                <m3e-chip className="article-code-language-chip" aria-hidden="true" variant="outlined">
                  <m3e-icon filled name="data_object" slot="icon" variant="rounded" />
                  {getLanguageLabel(language)}
                </m3e-chip>
                {rawCode && <CopyCodeButton code={rawCode} />}
              </m3e-toolbar>
              <pre {...props}>{children}</pre>
            </m3e-card>
          );
        }
      }
    }
    return <pre {...props}>{children}</pre>;
  },
} as Components;

export function createMarkdownComponents(wordRendering?: NarrationRenderState): Components {
  if (!wordRendering?.enabled) {
    return markdownComponents;
  }

  return {
    ...markdownComponents,
    p: createNarratedElement('p', wordRendering),
    li: createNarratedElement('li', wordRendering),
    h1: createNarratedElement('h1', wordRendering),
    h2: createNarratedElement('h2', wordRendering),
    h3: createNarratedElement('h3', wordRendering),
    h4: createNarratedElement('h4', wordRendering),
    h5: createNarratedElement('h5', wordRendering),
    h6: createNarratedElement('h6', wordRendering),
    blockquote: createNarratedElement('blockquote', wordRendering),
  };
}

