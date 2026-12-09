// An organization's website. The backend saves it with http:// or https:// in front; these
// keep the link pointing outside the app even for one saved before that rule.

/** The address a website's link opens: always an absolute one. */
export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`
}

/** The website as it is shown: without https:// or www. */
export function websiteLabel(website: string): string {
  return website.replace(/^https?:\/\/(www\.)?/i, '')
}
