#!/usr/bin/env node
// Claude Code PreToolUse hook for the reviewer subagent: lets a Bash command
// run only if every part of it is on a short list of commands that only read.
//
// It is an allow-list, so anything it doesn't know is refused: a command not
// listed below, a git subcommand not listed below, a redirect to a file, a
// command substitution, or a flag that makes a listed command write or run
// another program. Redirects to /dev/null and "2>&1" are allowed.
//
// Wired up in .claude/agents/reviewer.md, so it runs for that agent only.
//
// Input: the hook JSON on stdin. Output: exit 0 to allow, exit 2 with the
// reason on stderr to block (Claude Code shows that reason to the agent).

import { readFileSync } from 'node:fs'

// Commands that only read, whatever their arguments.
const READ_COMMANDS = new Set([
  'grep',
  'egrep',
  'fgrep',
  'rg',
  'ls',
  'cat',
  'head',
  'tail',
  'wc',
  'uniq',
  'cut',
  'tr',
  'nl',
  'diff',
  'cmp',
  'file',
  'stat',
  'basename',
  'dirname',
  'realpath',
  'pwd',
  'cd',
  'echo',
  'printf',
  'test',
  '[',
  'true',
  'false',
  'date',
  'which',
])
// Commands that read unless given one of these flags.
const READ_UNLESS = new Map([
  ['sort', /^(-o|--output)/],
  ['find', /^-(delete|exec|execdir|ok|okdir|fprint|fprintf|fls)/],
  ['sed', /^(-[a-zA-Z]*i|--in-place)/],
])
// Git subcommands that only read, whatever their arguments.
const GIT_READ = new Set([
  'diff',
  'log',
  'show',
  'status',
  'blame',
  'merge-base',
  'rev-parse',
  'rev-list',
  'ls-files',
  'ls-tree',
  'cat-file',
  'shortlog',
  'describe',
  'grep',
  'name-rev',
  'diff-tree',
  'for-each-ref',
  'show-ref',
  'whatchanged',
  'cherry',
  'range-diff',
])
// Git subcommands that read only with these arguments (and write with others).
const GIT_READ_WITH = new Map([
  ['branch', /^(--list|-l|-a|--all|-r|--remotes|-v|-vv|--show-current|--contains|--merged|--no-merged|--format=.*)$/],
  ['remote', /^(-v|--verbose|show|get-url)$/],
  ['tag', /^(--list|-l|-n\d*|--contains|--sort=.*)$/],
  ['stash', /^(list|show)$/],
  ['config', /^(--get|--get-all|--list|-l|--show-origin|--local|--global)$/],
  ['worktree', /^list$/],
])
// Words in the list above that are followed by a value (a commit, a name or a key).
const GIT_TAKES_VALUE = /^(--contains|--merged|--no-merged|show|get-url|--get|--get-all)$/
// Flags that make a reading git command write a file or run another program.
const GIT_BAD_FLAG = /^(--output(=|$)|--ext-diff$|--textconv$|-O.+|--open-files-in-pager|--paginate$|-p$)/
// Global git options that are safe before the subcommand, and whether they take a value.
const GIT_GLOBAL = new Map([
  ['--no-pager', false],
  ['--no-optional-locks', false],
  ['-C', true],
])

/**
 * Splits a command line into simple commands, each a list of words, honouring
 * quotes. Returns a string instead when the line has something that can't be
 * checked: a redirect to a file, a substitution, or an unclosed quote.
 */
function parse(command) {
  const segments = []
  let words = []
  let current = ''
  let hasCurrent = false
  let quote = null

  const endWord = () => {
    if (hasCurrent) words.push(current)
    current = ''
    hasCurrent = false
  }
  const endSegment = () => {
    endWord()
    if (words.length > 0) segments.push(words)
    words = []
  }

  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i]
    if (quote === "'") {
      if (ch === "'") quote = null
      else current += ch
      continue
    }
    if (ch === '`' || (ch === '$' && command[i + 1] === '(')) return 'it runs a command inside another ($(...) or backticks)'
    if (quote === '"') {
      if (ch === '"') quote = null
      else current += ch
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      hasCurrent = true
    } else if (ch === '\\') {
      if (command[i + 1] === '\n') {
        i += 1 // a line continuation: the next line is the same command
        continue
      }
      current += command[i + 1] ?? ''
      hasCurrent = true
      i += 1
    } else if (ch === '>') {
      // Allowed: "2>&1", and any redirect to /dev/null. Everything else writes a file.
      const rest = command.slice(i).match(/^>>?\s*(&\d|\/dev\/null(?=[\s;|&)]|$))/)
      if (!rest) return 'it redirects output to a file'
      if (/^\d*$/.test(current)) {
        current = ''
        hasCurrent = false
      }
      endWord()
      i += rest[0].length - 1
    } else if (ch === '<') {
      if (command[i + 1] === '(' || command[i + 1] === '<') return 'it uses a heredoc or a process substitution'
      endWord()
    } else if (/\s/.test(ch) && ch !== '\n') {
      endWord()
    } else if (';|&\n'.includes(ch)) {
      endSegment()
    } else if (ch === '(' || ch === ')' || (ch === '{' && !hasCurrent && /\s/.test(command[i + 1] ?? ' '))) {
      // A "{" inside a word, as in stash@{0} or HEAD@{1}, is only text.
      return 'it uses a subshell or a group'
    } else {
      current += ch
      hasCurrent = true
    }
  }
  if (quote) return 'it has an unclosed quote'
  endSegment()
  return segments
}

/** Returns why a git command isn't read-only, or null. */
function checkGit(args) {
  let i = 0
  while (i < args.length && args[i].startsWith('-')) {
    if (!GIT_GLOBAL.has(args[i])) return `git ${args[i]} is not on the reviewer's list`
    i += GIT_GLOBAL.get(args[i]) ? 2 : 1
  }
  const sub = args[i]
  if (sub === undefined) return null // plain "git" prints help
  const rest = args.slice(i + 1)

  if (GIT_READ.has(sub)) {
    const bad = rest.find((a) => GIT_BAD_FLAG.test(a))
    return bad ? `git ${sub} ${bad} can write a file or run another program` : null
  }
  const allowed = GIT_READ_WITH.get(sub)
  if (allowed) {
    // After --list, the remaining words are patterns to match, not names to create.
    if (rest.includes('--list') || rest.includes('-l')) return null
    // A bare "git stash" stashes the working tree.
    if (sub === 'stash' && rest.length === 0) return 'git stash with no arguments changes the working tree'
    // A word is allowed if it is on the list, or is the value of a flag that takes one.
    const bad = rest.find(
      (a, n) => !allowed.test(a) && !(n > 0 && GIT_TAKES_VALUE.test(rest[n - 1]) && !a.startsWith('-')),
    )
    return bad === undefined ? null : `git ${sub} ${bad} can change the repo`
  }
  return `git ${sub} is not on the reviewer's list of commands that only read`
}

/** Returns why a command line isn't read-only, or null. */
function findProblem(command) {
  const segments = parse(command)
  if (typeof segments === 'string') return segments

  for (const words of segments) {
    const name = words[0].split(/[\\/]/).pop().replace(/\.exe$/i, '')
    const args = words.slice(1)
    if (/^\w+=/.test(words[0])) return `it sets a variable (${words[0]})`

    if (name === 'git') {
      const problem = checkGit(args)
      if (problem) return problem
      continue
    }
    if (READ_COMMANDS.has(name)) continue
    const unless = READ_UNLESS.get(name)
    if (unless) {
      const bad = args.find((a) => unless.test(a))
      if (bad) return `${name} ${bad} writes or runs another command`
      continue
    }
    return `${name} is not on the reviewer's list of commands that only read`
  }
  return null
}

function main() {
  let input
  try {
    input = JSON.parse(readFileSync(0, 'utf8').replace(/^﻿/, ''))
  } catch {
    return 0 // not a hook payload: nothing to check
  }
  if (input === null || typeof input !== 'object' || input.tool_name !== 'Bash') return 0
  const command = input.tool_input?.command
  if (typeof command !== 'string') return 0

  const problem = findProblem(command)
  if (problem === null) return 0
  process.stderr.write(
    `Blocked: the reviewer only reads, and this command was refused because ${problem}. ` +
      'Allowed: git diff, log, show, status, blame, merge-base, rev-parse, ls-files and the like; ' +
      'grep, rg, ls, cat, head, tail, wc, sort, find and sed without flags that write; pipes between them. ' +
      'Do not look for another route. If the review needs this command, list it under "Not checked" with the command that would check it.\n',
  )
  return 2
}

process.exitCode = main()
