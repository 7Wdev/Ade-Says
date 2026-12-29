const COMMON_KEYWORDS = [
  'break', 'case', 'catch', 'class', 'continue', 'default', 'do', 'else', 'finally',
  'for', 'if', 'import', 'in', 'new', 'return', 'switch', 'throw', 'try', 'while',
];

export const KEYWORDS: Record<string, Set<string>> = {
  javascript: new Set([
    ...COMMON_KEYWORDS, 'async', 'await', 'const', 'debugger', 'delete', 'export', 'extends',
    'from', 'function', 'get', 'instanceof', 'let', 'of', 'set', 'static', 'super',
    'this', 'typeof', 'var', 'void', 'with', 'yield',
  ]),
  typescript: new Set([
    ...COMMON_KEYWORDS, 'abstract', 'any', 'as', 'asserts', 'async', 'await', 'boolean',
    'const', 'declare', 'enum', 'export', 'extends', 'from', 'function', 'implements',
    'infer', 'interface', 'keyof', 'let', 'namespace', 'never', 'number', 'of', 'override',
    'private', 'protected', 'public', 'readonly', 'satisfies', 'static', 'string', 'symbol',
    'this', 'type', 'typeof', 'undefined', 'unique', 'unknown', 'var', 'void', 'yield',
  ]),
  c: new Set([
    ...COMMON_KEYWORDS, 'auto', 'char', 'const', 'double', 'enum', 'extern', 'float',
    'goto', 'inline', 'int', 'long', 'register', 'restrict', 'short', 'signed', 'sizeof',
    'static', 'struct', 'typedef', 'union', 'unsigned', 'void', 'volatile',
  ]),
  cpp: new Set([
    ...COMMON_KEYWORDS, 'alignas', 'alignof', 'auto', 'bool', 'char', 'concept', 'const',
    'constexpr', 'consteval', 'constinit', 'decltype', 'delete', 'double', 'enum', 'explicit',
    'export', 'extern', 'float', 'friend', 'inline', 'int', 'long', 'mutable', 'namespace',
    'noexcept', 'nullptr', 'operator', 'private', 'protected', 'public', 'requires', 'short',
    'signed', 'sizeof', 'static', 'struct', 'template', 'this', 'thread_local', 'typedef',
    'typename', 'union', 'unsigned', 'using', 'virtual', 'void', 'volatile',
  ]),
  csharp: new Set([
    ...COMMON_KEYWORDS, 'abstract', 'as', 'async', 'await', 'base', 'bool', 'byte', 'const',
    'decimal', 'delegate', 'double', 'dynamic', 'event', 'explicit', 'extern', 'float', 'implicit',
    'int', 'interface', 'internal', 'is', 'lock', 'long', 'namespace', 'object', 'operator',
    'out', 'override', 'params', 'private', 'protected', 'public', 'readonly', 'record', 'ref',
    'sbyte', 'sealed', 'short', 'sizeof', 'stackalloc', 'static', 'string', 'struct', 'this',
    'uint', 'ulong', 'unchecked', 'unsafe', 'ushort', 'using', 'virtual', 'void', 'volatile',
  ]),
  ruby: new Set([
    'alias', 'and', 'begin', 'break', 'case', 'class', 'def', 'defined', 'do', 'else',
    'elsif', 'end', 'ensure', 'for', 'if', 'in', 'module', 'next', 'not', 'or', 'redo',
    'rescue', 'retry', 'return', 'self', 'super', 'then', 'undef', 'unless', 'until',
    'when', 'while', 'yield',
  ]),
  dart: new Set([
    ...COMMON_KEYWORDS, 'abstract', 'as', 'assert', 'async', 'await', 'base', 'const',
    'covariant', 'deferred', 'dynamic', 'export', 'extends', 'extension', 'external', 'factory',
    'final', 'get', 'implements', 'interface', 'late', 'library', 'mixin', 'of', 'on',
    'operator', 'part', 'required', 'sealed', 'set', 'show', 'static', 'super', 'sync',
    'this', 'typedef', 'var', 'void', 'when', 'with', 'yield',
  ]),
  rust: new Set([
    'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum',
    'extern', 'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod',
    'move', 'mut', 'pub', 'ref', 'return', 'self', 'Self', 'static', 'struct', 'super',
    'trait', 'true', 'type', 'unsafe', 'use', 'where', 'while',
  ]),
  python: new Set([
    'and', 'as', 'assert', 'async', 'await', 'break', 'case', 'class', 'continue', 'def',
    'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import',
    'in', 'is', 'lambda', 'match', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return',
    'try', 'while', 'with', 'yield',
  ]),
  java: new Set([
    ...COMMON_KEYWORDS, 'abstract', 'assert', 'boolean', 'byte', 'char', 'const', 'double',
    'enum', 'extends', 'final', 'float', 'goto', 'implements', 'instanceof', 'int', 'interface',
    'long', 'native', 'package', 'private', 'protected', 'public', 'short', 'static', 'strictfp',
    'super', 'synchronized', 'this', 'throws', 'transient', 'void', 'volatile',
  ]),
  kotlin: new Set([
    'as', 'break', 'by', 'catch', 'class', 'constructor', 'continue', 'data', 'do', 'else',
    'enum', 'false', 'finally', 'for', 'fun', 'get', 'if', 'import', 'in', 'interface',
    'internal', 'is', 'lateinit', 'object', 'open', 'operator', 'out', 'override', 'package',
    'private', 'protected', 'public', 'return', 'sealed', 'set', 'super', 'this', 'throw',
    'true', 'try', 'typealias', 'val', 'var', 'when', 'while',
  ]),
  go: new Set([
    'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'fallthrough',
    'for', 'func', 'go', 'goto', 'if', 'import', 'interface', 'map', 'package', 'range',
    'return', 'select', 'struct', 'switch', 'type', 'var',
  ]),
  swift: new Set([
    'as', 'associatedtype', 'break', 'case', 'catch', 'class', 'continue', 'convenience',
    'defer', 'deinit', 'do', 'else', 'enum', 'extension', 'fallthrough', 'fileprivate', 'final',
    'for', 'func', 'get', 'guard', 'if', 'import', 'in', 'init', 'inout', 'internal', 'is',
    'lazy', 'let', 'mutating', 'open', 'operator', 'override', 'private', 'protocol', 'public',
    'repeat', 'required', 'return', 'self', 'set', 'static', 'struct', 'subscript', 'super',
    'switch', 'throw', 'throws', 'try', 'typealias', 'var', 'where', 'while',
  ]),
  php: new Set([
    ...COMMON_KEYWORDS, 'abstract', 'and', 'array', 'as', 'callable', 'clone', 'const',
    'declare', 'echo', 'empty', 'endfor', 'endforeach', 'endif', 'endswitch', 'endwhile',
    'extends', 'final', 'fn', 'foreach', 'function', 'global', 'implements', 'include',
    'instanceof', 'interface', 'isset', 'list', 'match', 'namespace', 'or', 'private',
    'protected', 'public', 'readonly', 'require', 'static', 'trait', 'unset', 'use', 'var',
    'xor', 'yield',
  ]),
  shell: new Set([
    'case', 'do', 'done', 'elif', 'else', 'esac', 'export', 'fi', 'for', 'function', 'if',
    'in', 'local', 'readonly', 'return', 'select', 'then', 'time', 'until', 'while',
  ]),
  sql: new Set([
    'ADD', 'ALTER', 'AND', 'AS', 'ASC', 'BEGIN', 'BETWEEN', 'BY', 'CASE', 'CREATE',
    'DATABASE', 'DELETE', 'DESC', 'DISTINCT', 'DROP', 'ELSE', 'END', 'EXISTS', 'FROM',
    'FULL', 'GROUP', 'HAVING', 'IN', 'INDEX', 'INNER', 'INSERT', 'INTO', 'IS', 'JOIN',
    'LEFT', 'LIKE', 'LIMIT', 'NOT', 'NULL', 'ON', 'OR', 'ORDER', 'OUTER', 'PRIMARY',
    'PROCEDURE', 'RIGHT', 'SELECT', 'SET', 'TABLE', 'THEN', 'TRUNCATE', 'UNION',
    'UNIQUE', 'UPDATE', 'VALUES', 'VIEW', 'WHEN', 'WHERE', 'WITH',
  ]),
};

export const CONSTANTS = new Set([
  'true', 'false', 'null', 'undefined', 'NaN', 'Infinity', 'True', 'False', 'None',
  'nil', 'NULL', 'nullptr',
]);
