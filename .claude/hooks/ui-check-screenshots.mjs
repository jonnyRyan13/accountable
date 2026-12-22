#!/usr/bin/env node
// Claude Code PreToolUse hook for the ui-check subagent: a Playwright MCP tool
// may only save a file inside the repo's .playwright-mcp/ folder, which git
// ignores.
//
// Any Playwright tool that is given a "filename" is checked. A screenshot must
// be given one, so that where it lands never depends on the server's default.
// A relative filename is read from the repo root, as the Playwright MCP server
// reads it.
//
// Wired up in .claude/agents/ui-check.md, so it runs for that agent only.
//
// Input: the hook JSON on stdin. Output: exit 0 to allow, exit 2 with the
// reason on stderr to block (Claude Code shows that reason to the agent).

import { readFileSync } from 'node:fs'
import path from 'node:path'

const FOLDER = '.playwright-mcp'
const SCREENSHOT = 'mcp__playwright__browser_take_screenshot'

/** Returns why this tool call must not run, or null. */
function findProblem(input) {
  if (input === null || typeof input !== 'object') return null
  const tool = input.tool_name
  if (typeof tool !== 'string' || !tool.startsWith('mcp__playwright__')) return null
  const filename = input.tool_input?.filename

  if (filename === undefined || filename === null || filename === '') {
    return tool === SCREENSHOT ? 'the screenshot was given no filename' : null
  }
  if (typeof filename !== 'string') return 'the filename is not text'

  const root = path.resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd())
  const folder = path.join(root, FOLDER)
  const target = path.resolve(root, filename)
  const relative = path.relative(folder, target)
  // Inside the folder: a relative path that neither climbs out nor jumps to another drive.
  const inside = relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
  return inside ? null : `"${filename}" is outside ${FOLDER}/`
}

function main() {
  let input
  try {
    input = JSON.parse(readFileSync(0, 'utf8').replace(/^﻿/, ''))
  } catch {
    return 0 // not a hook payload: nothing to check
  }
  const problem = findProblem(input)
  if (problem === null) return 0
  process.stderr.write(
    `Blocked: ${problem}. ui-check saves files only in ${FOLDER}/ at the repo root, which git ignores. ` +
      `Give the filename as ${FOLDER}/<page>-<mode>.png, such as ${FOLDER}/pipeline-dark.png, and try again.\n`,
  )
  return 2
}

process.exitCode = main()
