import { expect, test } from 'vitest'
import { websiteHref, websiteLabel } from './website'

test('a website link always leaves the app', () => {
  expect(websiteHref('https://www.acme.com')).toBe('https://www.acme.com')
  expect(websiteHref('http://acme.com')).toBe('http://acme.com')
  expect(websiteHref('acme.com')).toBe('https://acme.com')
  expect(websiteHref('javascript:alert(1)')).toBe('https://javascript:alert(1)')
})

test('a website is shown without https:// or www.', () => {
  expect(websiteLabel('https://www.acme.com/about')).toBe('acme.com/about')
  expect(websiteLabel('acme.com')).toBe('acme.com')
})
