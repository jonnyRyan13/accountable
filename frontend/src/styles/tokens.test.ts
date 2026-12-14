// The app's own code has no Node types; this test needs them to read the style files.
/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// Vitest hands back CSS files empty, so the test reads them from the disk. It runs from frontend/.
const SRC = 'src'
const TOKENS = 'src/styles/tokens.css'

/** Every source file under frontend/src, as a path with forward slashes. */
function sourceFiles(): string[] {
  return readdirSync(SRC, { recursive: true, encoding: 'utf8' })
    .map((path) => `${SRC}/${path.replaceAll('\\', '/')}`)
    .filter((path) => /\.(css|ts|tsx)$/.test(path))
}

const WRITTEN_COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/

test('no color is written outside tokens.css', () => {
  const found: string[] = []
  for (const path of sourceFiles()) {
    if (path === TOKENS || /\.test\.tsx?$/.test(path)) continue
    const lines: string[] = readFileSync(path, 'utf8').split('\n')
    lines.forEach((line, index) => {
      if (WRITTEN_COLOR.test(line)) found.push(`${path}:${index + 1}: ${line.trim()}`)
    })
  }
  expect(found).toEqual([])
})

// ---- The tokens themselves -------------------------------------------------------------------

type Tokens = Record<string, string>

/** The `--name: value` pairs inside the block that starts with this selector. */
function block(selector: string): Tokens {
  const css = readFileSync(TOKENS, 'utf8')
  const start = css.indexOf(`${selector} {`)
  if (start === -1) return {}
  const body = css.slice(start, css.indexOf('}', start))
  const tokens: Tokens = {}
  for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) tokens[name] = value.trim()
  return tokens
}

const light = block(':root')
/** Dark mode changes some tokens and keeps the rest. */
const dark = { ...light, ...block(":root[data-theme='dark']") }

/** How bright a `#rrggbb` color is, from 0 to 1, as WCAG measures it. */
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(tokens: Tokens, text: string, background: string): number {
  const [a, b] = [luminance(tokens[text]), luminance(tokens[background])]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const BRANDS = ['green', 'marigold', 'coral', 'cerulean', 'raspberry', 'slate']
const TEXT = ['--ink', '--ink-soft', ...BRANDS.map((brand) => `--${brand}-text`)]

test('dark mode has its own colors, and every one is also a light token', () => {
  const changed = block(":root[data-theme='dark']")
  expect(Object.keys(changed)).toContain('--page')
  for (const name of Object.keys(changed)) expect(light, name).toHaveProperty(name)
})

test.each(TEXT)('in dark mode %s is at least 4.5:1 against the page, a panel and a raised surface', (text) => {
  for (const background of ['--page', '--panel', '--raised']) {
    expect(contrast(dark, text, background), `${text} on ${background}`).toBeGreaterThanOrEqual(4.5)
  }
})

test.each(BRANDS)('in dark mode the %s tag text is at least 4.5:1 against its tint', (brand) => {
  expect(contrast(dark, `--${brand}-text`, `--${brand}-tint`)).toBeGreaterThanOrEqual(4.5)
})

test.each([
  ['light', light],
  ['dark', dark],
])('in %s mode the text on fixed backgrounds can be read', (_mode, tokens) => {
  expect(contrast(tokens, '--white', '--message')).toBeGreaterThanOrEqual(4.5)
  expect(contrast(tokens, '--white', '--message-error')).toBeGreaterThanOrEqual(4.5)
  expect(contrast(tokens, '--midnight', '--green')).toBeGreaterThanOrEqual(4.5)
  expect(contrast(tokens, '--mist', '--sidebar')).toBeGreaterThanOrEqual(4.5)
  // White on Raspberry is only ever bold at 14 px or more, where 3:1 is enough.
  expect(contrast(tokens, '--white', '--raspberry')).toBeGreaterThanOrEqual(3)
})
