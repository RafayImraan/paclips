const placeholderDomains = [
  "example.com",
  "example.org",
  "example.net",
  "your-domain.com",
  "yourdomain.com",
  "example",
];

export function isPlaceholderDomain(hostname: string) {
  const host = hostname.trim().toLowerCase();
  return placeholderDomains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export function isPlaceholderEmail(value: string) {
  const domain = value.trim().toLowerCase().split("@")[1] ?? "";
  return isPlaceholderDomain(domain);
}
