// A made-up address: a link that ends up on any other one leaves our site
const OWN_SITE = "https://own-site.invalid";

// Only paths on our own site, read the way a browser reads them, so a link can't send people to another website
export function safeNextPath(value: string | null | undefined): string {
  if (!value?.startsWith("/") || !URL.canParse(value, OWN_SITE)) return "/";
  const { origin, pathname, search, hash } = new URL(value, OWN_SITE);
  // "/.//evil.com" turns into "//evil.com", which a browser reads as another website
  if (origin !== OWN_SITE || pathname.startsWith("//")) return "/";
  return `${pathname}${search}${hash}`;
}
