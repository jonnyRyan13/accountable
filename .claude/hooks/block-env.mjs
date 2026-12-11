#!/usr/bin/env node
// Claude Code PreToolUse hook: blocks any edit to a .env file.
//
// Protected: a file named ".env" or starting with ".env." in any folder, with
// either slash direction and any letter case. This mirrors .gitignore
// (".env", ".env.*"). Allowed: ".env.example", the tracked template.
// Not protected: names that merely contain "env" (environment.ts, .envrc).
//
// File tools (Edit, Write, MultiEdit, NotebookEdit) are checked exactly, by
// target path. Shell commands (Bash, PowerShell, Monitor) are checked on a
// best-effort basis: only commands that plainly write to such a file are
// caught. Scripts, variables and commands that never name the file get past.
//
// Input: the hook JSON on stdin. Output: exit 0 to allow, exit 2 with the
// reason on stderr to block (Claude Code shows that reason to the agent).

import { readFileSync } from 'node:fs'

const ALLOWED_NAMES = new Set(['.env.example'])
const FILE_WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

/** Last path segment, lower-cased, the way Windows would resolve it. */
function baseName(path) {
  const last = String(path).split(/[\\/]/).pop() ?? ''
  // Windows ignores trailing dots and spaces, and ":stream" names the same file.
  return last
    .replace(/:.*$/, '')
    .replace(/[. ]+$/, '')
    .toLowerCase()
}

function isProtectedPath(path) {
  if (typeof path !== 'string' || path === '') return false
  const name = baseName(path)
  if (ALLOWED_NAMES.has(name)) return false
  return name === '.env' || name.startsWith('.env.')
}

/** Same as isProtectedPath, but also treats globs such as ".env*" as a hit. */
function isProtectedShellWord(word) {
  // dd of=PATH, --output=PATH, -Path:PATH
  const cleaned = word.replace(/^-*[a-z][a-z-]*[=:](?![\\/])/i, '')
  if (isProtectedPath(cleaned)) return true
  // Bash drops a backslash before an ordinary character: ".en\v" is ".env".
  if (isProtectedPath(cleaned.replace(/\\/g, ''))) return true
  const last = cleaned.split(/[\\/]/).pop() ?? ''
  return /^\.env[.]?[*?[]/i.test(last)
}

// Commands that change every file they are given.
const WRITES_ANY_ARG = new Set([
  'rm',
  'del',
  'erase',
  'unlink',
  'shred',
  'truncate',
  'touch',
  'mv',
  'move',
  'ren',
  'rename',
  'tee',
  'sponge',
  'dd',
  'patch',
  'chmod',
  'chown',
  'rimraf',
  'sc',
  'start-transcript',
  'set-itemproperty',
  'attrib',
  'icacls',
  'remove-item',
  'ri',
  'move-item',
  'mi',
  'rename-item',
  'rni',
  'set-content',
  'add-content',
  'ac',
  'clear-content',
  'clc',
  'out-file',
  'tee-object',
  'new-item',
  'ni',
  'export-csv',
])
// Commands that only change their destination, which comes last.
const WRITES_LAST_ARG = new Set([
  'cp',
  'copy',
  'xcopy',
  'robocopy',
  'ln',
  'install',
  'rsync',
  'scp',
  'copy-item',
  'cpi',
])
// Commands that only write when given an in-place flag.
const IN_PLACE_EDITORS = new Set(['sed', 'gsed', 'perl', 'ruby', 'awk', 'gawk'])
// Flags that name an output file, for any command (curl -o, sort -o, iwr -OutFile).
const OUTPUT_FLAG = /^(-o|--output|--output-document|-outfile|-out|-filepath)$/i
// Shells whose heredoc body is itself a script and so must still be checked.
const HEREDOC_RUNNER = /(^|[\s;|&(])(bash|sh|zsh|dash|pwsh|powershell|cmd)(\.exe)?(\s|$)/i
// Commands that run another command line passed as a string.
const SHELL_RUNNERS = new Set([
  'bash',
  'sh',
  'zsh',
  'dash',
  'pwsh',
  'powershell',
  'cmd',
  'eval',
  'iex',
  'invoke-expression',
  'wsl',
  'xargs',
])
const GIT_WRITE_SUBCOMMANDS = new Set(['rm', 'mv', 'restore', 'checkout', 'clean', 'stash'])
const PREFIX_WORDS = new Set(['sudo', 'command', 'env', 'time', 'nohup', 'exec', 'npx', 'busybox', '&', '.'])
const SHELL_TOOLS = new Set(['Bash', 'PowerShell', 'Monitor'])

/**
 * Drops heredoc bodies, which are data and not commands, so that text such as
 * "echo X > .env" written into some other file is not mistaken for a write.
 * The body is kept when the heredoc feeds a shell, where it is a script.
 */
function stripHeredocBodies(command) {
  const lines = command.split('\n')
  const kept = []
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    kept.push(line)
    const opener = line.match(/<<-?\s*(["']?)([A-Za-z_]\w*)\1/)
    if (!opener || line.includes('<<<')) continue
    const end = lines.findIndex((l, n) => n > i && l.trim() === opener[2])
    if (end < 0) continue
    if (HEREDOC_RUNNER.test(line)) kept.push(...lines.slice(i + 1, end))
    i = end
  }
  return kept.join('\n')
}

/**
 * Splits a command line into segments (one per simple command) of words,
 * honouring quotes. Each word is { text, redirect } where redirect is true
 * when the word is the target of ">" or ">>".
 */
function splitCommand(command) {
  const segments = []
  let words = []
  let current = ''
  let hasCurrent = false
  let quote = null
  let redirectNext = false

  const endWord = () => {
    if (hasCurrent) {
      words.push({ text: current, redirect: redirectNext })
      redirectNext = false
    }
    current = ''
    hasCurrent = false
  }
  const endSegment = () => {
    endWord()
    if (words.length > 0) segments.push(words)
    words = []
    redirectNext = false
  }

  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i]
    if (quote) {
      if (ch === quote) quote = null
      else current += ch
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      hasCurrent = true
    } else if (ch === '>') {
      // Drop a file-descriptor prefix such as the "2" in "2>".
      if (/^\d*$/.test(current)) {
        current = ''
        hasCurrent = false
      }
      endWord()
      while ('>|&'.includes(command[i + 1] ?? ' ')) i += 1
      redirectNext = true
    } else if (/\s/.test(ch) && ch !== '\n') {
      endWord()
    } else if (';|&\n(){}`'.includes(ch)) {
      endSegment()
    } else {
      current += ch
      hasCurrent = true
    }
  }
  endSegment()
  return segments
}

/** Returns the protected file a command plainly writes to, or null. */
function findShellWrite(command, depth = 0) {
  if (typeof command !== 'string' || depth > 3) return null

  // .NET calls such as [IO.File]::WriteAllText('.env', ...).
  const dotnet = command.matchAll(
    /::(WriteAll|AppendAll|Delete|Create|Move|Replace|Copy|OpenWrite|Open|SetAttributes)\w*\(([^)]*)\)/gi,
  )
  for (const call of dotnet) {
    const callArgs = call[2].split(',').map((a) => a.trim().replace(/^["']|["']$/g, ''))
    // Copy only writes its destination, the second argument.
    const written = call[1].toLowerCase() === 'copy' ? callArgs.slice(1, 2) : callArgs
    const hit = written.find(isProtectedShellWord)
    if (hit) return hit
  }

  for (const words of splitCommand(command)) {
    const redirected = words.find((w) => w.redirect && isProtectedShellWord(w.text))
    if (redirected) return redirected.text

    const plain = words.filter((w) => !w.redirect).map((w) => w.text)
    while (plain.length > 0 && (PREFIX_WORDS.has(plain[0].toLowerCase()) || /^\w+=/.test(plain[0]))) {
      plain.shift()
    }
    if (plain.length === 0) continue

    const name = baseName(plain[0]).replace(/\.exe$/, '')
    const args = plain.slice(1)
    const hits = args.filter(isProtectedShellWord)

    if (SHELL_RUNNERS.has(name)) {
      for (const arg of args) {
        const nested = findShellWrite(arg, depth + 1)
        if (nested) return nested
      }
      // Drop the runner's own switches (cmd /c, bash -c) before re-reading the rest.
      const rest = args.filter((a) => !/^(-[a-z]+|\/[a-z])$/i.test(a))
      const joined = findShellWrite(rest.join(' '), depth + 1)
      if (joined) return joined
    }

    if (hits.length === 0) continue

    const outputIndex = args.findIndex((a) => OUTPUT_FLAG.test(a))
    if (outputIndex >= 0 && isProtectedShellWord(args[outputIndex + 1] ?? '')) return args[outputIndex + 1]
    if (name === 'find' && args.some((a) => /^-(delete|exec|execdir|ok)$/.test(a))) return hits[0]

    if (WRITES_ANY_ARG.has(name)) return hits[0]
    if (WRITES_LAST_ARG.has(name)) {
      const positional = args.filter((a) => !a.startsWith('-'))
      const last = positional[positional.length - 1]
      if (last !== undefined && isProtectedShellWord(last)) return last
      const destIndex = args.findIndex((a) => /^-(dest|destination|t|target-directory)$/i.test(a))
      if (destIndex >= 0 && isProtectedShellWord(args[destIndex + 1] ?? '')) return args[destIndex + 1]
      const destColon = args.find((x) => /^-(dest|destination)[:=]/i.test(x) && isProtectedShellWord(x))
      if (destColon !== undefined) return destColon
    }
    if (IN_PLACE_EDITORS.has(name) && args.some((a) => /^-[a-z0-9]*i/i.test(a) || a.startsWith('--in-place'))) {
      return hits[0]
    }
    if (name === 'git' && args.some((a) => GIT_WRITE_SUBCOMMANDS.has(a.toLowerCase()))) return hits[0]
  }
  return null
}

function refusal(target, how) {
  return (
    `Blocked: ${target} is a protected .env file (${how}). ` +
    'It holds local secrets, so the user edits it by hand and this agent must not create, change, move or delete it. ' +
    'Do not retry by another route. Tell the user exactly what to change in the file and let them do it. ' +
    'The tracked template .env.example is not protected and can be edited.'
  )
}

function decide(input) {
  if (input === null || typeof input !== 'object') return null
  const tool = input.tool_name
  const toolInput = input.tool_input
  if (typeof tool !== 'string' || toolInput === null || typeof toolInput !== 'object') return null

  if (SHELL_TOOLS.has(tool)) {
    if (typeof toolInput.command !== 'string') return null
    // A PowerShell backtick escapes the next character; Bash heredoc bodies are data.
    const command =
      tool === 'PowerShell' ? toolInput.command.replace(/`(?=[^\s])/g, '') : stripHeredocBodies(toolInput.command)
    const target = findShellWrite(command)
    return target ? refusal(target, `the ${tool} command writes to it`) : null
  }

  if (!FILE_WRITE_TOOLS.has(tool)) return null // reading is not this hook's job
  for (const key of ['file_path', 'notebook_path']) {
    if (isProtectedPath(toolInput[key])) return refusal(toolInput[key], `${tool} targets it`)
  }
  return null
}

function main() {
  let raw = ''
  try {
    raw = readFileSync(0, 'utf8')
  } catch {
    return 0 // no stdin: nothing to check
  }
  let input
  try {
    input = JSON.parse(raw.replace(/^﻿/, ''))
  } catch {
    return 0 // not a hook payload: nothing to check
  }
  const reason = decide(input)
  if (reason === null) return 0
  process.stderr.write(`${reason}\n`)
  return 2
}

process.exitCode = main()
