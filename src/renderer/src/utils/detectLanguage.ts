const EXT_MAP: Record<string, string> = {
  js: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  json: 'json',
  html: 'html',
  htm: 'html',
  xml: 'xml',
  css: 'css',
  scss: 'scss',
  less: 'less',
  md: 'markdown',
  markdown: 'markdown',
  sql: 'sql',
  py: 'python',
  rb: 'ruby',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  cs: 'csharp',
  go: 'go',
  rs: 'rust',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'ini',
  ini: 'ini',
  dockerfile: 'dockerfile',
  graphql: 'graphql',
  gql: 'graphql',
  php: 'php',
  swift: 'swift',
  kt: 'kotlin',
  r: 'r',
  lua: 'lua',
  dart: 'dart'
}

export function detectLanguage(content: string, ext?: string): string {
  // 1. File extension
  if (ext && EXT_MAP[ext.toLowerCase()]) {
    return EXT_MAP[ext.toLowerCase()]
  }

  if (!content || content.trim().length === 0) return 'plaintext'

  const trimmed = content.trim()

  // 2. JSON
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(trimmed)
      return 'json'
    } catch {
      // not json
    }
  }

  // 3. XML/HTML
  if (/<[a-z][\s\S]*>/i.test(trimmed)) {
    if (/<html/i.test(trimmed) || /<!DOCTYPE html/i.test(trimmed)) return 'html'
    return 'xml'
  }

  // 4. SQL
  if (/\b(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|FROM|WHERE|JOIN|GROUP BY|ORDER BY)\b/i.test(trimmed)) {
    return 'sql'
  }

  // 5. Markdown
  if (/^#{1,6} /m.test(trimmed) || /^\*\*\w/m.test(trimmed) || /^\[.+\]\(.+\)/m.test(trimmed)) {
    return 'markdown'
  }

  // 6. General code
  if (/\b(function|class|import|export|const|let|var|def|fn |async |await |return|if\s*\(|for\s*\()\b/.test(trimmed)) {
    return 'javascript'
  }

  return 'plaintext'
}
