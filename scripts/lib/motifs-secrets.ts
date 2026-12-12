// The shapes of a secret that must never be in the repository, in a file sent to browsers, or in a commit: a private key
// and the usual tokens. Shared by `scan:build` (the output of the build) and `scan:prive` (the tracked files and the
// lines a commit adds). A finding says the kind, never the value.
export const SECRET_PATTERNS: readonly [string, RegExp][] = [
  ["clé privée", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["jeton GitHub", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  ["clé d'API (sk-)", /\bsk-[A-Za-z0-9_-]{24,}\b/],
  ["clé AWS", /\bAKIA[0-9A-Z]{16}\b/],
  ["jeton Slack", /\bxox[abpr]-[A-Za-z0-9-]{10,}\b/],
  ["jeton JWT", /\beyJ[A-Za-z0-9_-]{20,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/],
];
