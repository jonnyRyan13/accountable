import { expect, test } from 'vitest'
import { moveMark, splitName } from './search'

test('a name splits round the part that was typed', () => {
  expect(splitName('Eleanor Voss', 'nor')).toEqual({ before: 'Elea', match: 'nor', after: ' Voss' })
})

test('the match ignores case and keeps the name as it is written', () => {
  expect(splitName('Northwind Traders', 'nor')).toEqual({ before: '', match: 'Nor', after: 'thwind Traders' })
  expect(splitName('Harbor Mills', 'MILLS')).toEqual({ before: 'Harbor ', match: 'Mills', after: '' })
})

test('only the first match is split out', () => {
  expect(splitName('Anna', 'n')).toEqual({ before: 'A', match: 'n', after: 'na' })
})

test('a name with no match stays whole', () => {
  expect(splitName('Nordic Freight', 'xyz')).toEqual({ before: 'Nordic Freight', match: '', after: '' })
  expect(splitName('Nordic Freight', '')).toEqual({ before: 'Nordic Freight', match: '', after: '' })
})

test('the mark moves down and up', () => {
  expect(moveMark(0, 4, 'down')).toBe(1)
  expect(moveMark(2, 4, 'up')).toBe(1)
})

test('the mark stops at each end', () => {
  expect(moveMark(3, 4, 'down')).toBe(3)
  expect(moveMark(0, 4, 'up')).toBe(0)
})

test('with nothing to mark, the mark stays at the start', () => {
  expect(moveMark(0, 0, 'down')).toBe(0)
  expect(moveMark(0, 0, 'up')).toBe(0)
})

test('the bold sits in the right place when lower case changes how long a name is', () => {
  // "İ" in lower case is two characters, an "i" and a dot above it.
  expect(splitName('İİ Nordic', 'nor')).toEqual({ before: 'İİ ', match: 'Nor', after: 'dic' })
  expect(splitName('İstanbul Freight', 'İst')).toEqual({ before: '', match: 'İst', after: 'anbul Freight' })
})

test('an accent matches however it is stored, as one character or as a letter and a mark', () => {
  expect(splitName('Cafe\u0301 Rouge', 'caf\u00e9 r')).toEqual({ before: '', match: 'Cafe\u0301 R', after: 'ouge' })
  expect(splitName('Caf\u00e9 Noir', 'CAFE\u0301')).toEqual({ before: '', match: 'Caf\u00e9', after: ' Noir' })
  expect(splitName('Émile et Fils', 'émile')).toEqual({ before: '', match: 'Émile', after: ' et Fils' })
})

test('a name the backend matched in a way that cannot be shown stays whole, with no bold', () => {
  expect(splitName('Straße Eins', 'strasse')).toEqual({ before: 'Straße Eins', match: '', after: '' })
  // Half of a letter can't be in bold: the "i" of "İ" without its dot.
  expect(splitName('İ', 'i')).toEqual({ before: 'İ', match: '', after: '' })
})

test('a match that starts on a whole letter is found past one that does not', () => {
  expect(splitName('İ ice', 'i')).toEqual({ before: 'İ ', match: 'i', after: 'ce' })
})
