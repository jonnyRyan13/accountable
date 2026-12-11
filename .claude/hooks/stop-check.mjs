#!/usr/bin/env node
// Claude Code Stop hook: run the quick checks when the agent finishes a turn.
//
// - Checks pass  -> exit 0 with no output, the agent stops.
// - Checks fail  -> print {"decision":"block","reason":...} on stdout and exit 0.
//                   Claude Code keeps the agent working and hands it the reason.
// - The hook input has "stop_hook_active": true when the agent is already
//   continuing because of a stop hook. Then we exit 0 straight away, so the
//   hook blocks at most once per turn and can never loop.
//
// Usage: node .claude/hooks/stop-check.mjs [command]
// The optional argument replaces the default command. It exists for testing.

import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_COMMAND = "npm run check:quick";
// Stay under the hook's own timeout in settings.json (600 s), so that a hung
// check is reported by this script instead of being cancelled silently.
const COMMAND_TIMEOUT_MS = 540_000;
const MAX_TAIL_LINES = 150;
const MAX_TAIL_CHARS = 12_000;
const MAX_BUFFER_CHARS = 400_000;

// The script lives in <project>/.claude/hooks/, so the project root is two up.
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const command = process.argv[2] || DEFAULT_COMMAND;

function readHookInput() {
  if (process.stdin.isTTY) return {};
  try {
    const raw = readFileSync(0, "utf8").trim();
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    // Empty, closed or malformed stdin: treat it as a first stop attempt.
    return {};
  }
}

function killTree(child) {
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-child.pid, "SIGKILL");
    }
  } catch {
    child.kill("SIGKILL");
  }
}

function runCommand() {
  return new Promise((done) => {
    let output = "";
    let timedOut = false;
    const append = (chunk) => {
      output += chunk;
      if (output.length > MAX_BUFFER_CHARS) output = output.slice(-MAX_BUFFER_CHARS);
    };

    const child = spawn(command, {
      cwd: projectRoot,
      shell: true,
      windowsHide: true,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
    });
    child.stdout.setEncoding("utf8").on("data", append);
    child.stderr.setEncoding("utf8").on("data", append);

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, COMMAND_TIMEOUT_MS);

    child.on("error", (error) => {
      clearTimeout(timer);
      done({ code: 1, output: `${output}\n${error.message}`, timedOut });
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      done({ code: code ?? 1, signal, output, timedOut });
    });
  });
}

// Terminal colour codes: ESC, "[", parameters, then a final letter.
const ANSI_CODES = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[ -/]*[@-~]`, "g");

function stripAnsi(text) {
  return text.replace(ANSI_CODES, "").replace(/\r\n?/g, "\n");
}

// npm prints "> package@version script" before each script it runs. The checks
// are chained with &&, so the last banner names the step that failed.
function lastNpmStep(text) {
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const banner = /^> (\S+)@\S+ (\S+)$/.exec(lines[i].trim());
    if (!banner) continue;
    const runs = /^> (.+)$/.exec((lines[i + 1] || "").trim());
    return { pkg: banner[1], script: banner[2], runs: runs ? runs[1] : "" };
  }
  return null;
}

function tail(text) {
  let lines = text.trimEnd().split("\n");
  let trimmed = false;
  if (lines.length > MAX_TAIL_LINES) {
    lines = lines.slice(-MAX_TAIL_LINES);
    trimmed = true;
  }
  let result = lines.join("\n");
  if (result.length > MAX_TAIL_CHARS) {
    result = result.slice(-MAX_TAIL_CHARS);
    trimmed = true;
  }
  return { text: result, trimmed };
}

async function main() {
  const input = readHookInput();
  if (input.stop_hook_active === true) return;

  const result = await runCommand();
  if (result.code === 0 && !result.timedOut) return;

  const clean = stripAnsi(result.output);
  const step = lastNpmStep(clean);
  const shown = tail(clean);

  const parts = [];
  if (result.timedOut) {
    parts.push(
      `Stop hook: \`${command}\` did not finish within ${COMMAND_TIMEOUT_MS / 1000} seconds and was stopped.`,
    );
  } else {
    parts.push(`Stop hook: \`${command}\` failed with exit code ${result.code}.`);
  }
  if (step) {
    const runs = step.runs ? `, which runs \`${step.runs}\`` : "";
    parts.push(`Failing step: npm script \`${step.script}\` in package \`${step.pkg}\`${runs}.`);
  }
  parts.push(
    "Fix the cause of the failure. Do not weaken or switch off a check. Then run the command again to confirm that it passes.",
  );
  parts.push(
    shown.trimmed ? "Output (trimmed to the end):" : "Output:",
    shown.text || "(the command printed nothing)",
  );

  process.stdout.write(JSON.stringify({ decision: "block", reason: parts.join("\n") }));
}

main()
  .catch((error) => {
    // A bug in this hook must never trap the agent in a turn.
    process.stderr.write(`stop-check hook error: ${error?.message ?? error}\n`);
  })
  .finally(() => {
    process.exitCode = 0;
  });
