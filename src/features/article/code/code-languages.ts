const ALIASES: Record<string, string> = {
  c: 'c',
  cc: 'cpp',
  'c++': 'cpp',
  cpp: 'cpp',
  cxx: 'cpp',
  cs: 'csharp',
  'c#': 'csharp',
  csharp: 'csharp',
  dart: 'dart',
  golang: 'go',
  html: 'markup',
  java: 'java',
  js: 'javascript',
  jsx: 'javascript',
  javascript: 'javascript',
  kt: 'kotlin',
  kotlin: 'kotlin',
  py: 'python',
  python: 'python',
  rb: 'ruby',
  ruby: 'ruby',
  rs: 'rust',
  rust: 'rust',
  sh: 'shell',
  shell: 'shell',
  bash: 'shell',
  zsh: 'shell',
  swift: 'swift',
  ts: 'typescript',
  tsx: 'typescript',
  typescript: 'typescript',
  xml: 'markup',
  yaml: 'yaml',
  yml: 'yaml',
};

const LABELS: Record<string, string> = {
  c: 'C',
  cpp: 'C++',
  csharp: 'C#',
  css: 'CSS',
  dart: 'Dart',
  go: 'Go',
  java: 'Java',
  javascript: 'JavaScript',
  json: 'JSON',
  kotlin: 'Kotlin',
  markup: 'HTML',
  php: 'PHP',
  python: 'Python',
  ruby: 'Ruby',
  rust: 'Rust',
  scss: 'SCSS',
  shell: 'Shell',
  sql: 'SQL',
  swift: 'Swift',
  typescript: 'TypeScript',
  yaml: 'YAML',
};

export function normalizeLanguage(language: string) {
  const name = language.trim().toLowerCase();
  return ALIASES[name] ?? name;
}

export function getLanguageLabel(language: string) {
  return LABELS[normalizeLanguage(language)] ?? language.toUpperCase();
}
