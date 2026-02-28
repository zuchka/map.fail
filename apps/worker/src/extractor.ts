import type { CheerioAPI } from "crawlee";

export interface ExtractedLink {
  href: string;
  text: string;
  isExternal: boolean;
}

const SKIP_SCHEMES = ["mailto:", "tel:", "javascript:", "data:", "ftp:", "#"];

export function extractLinks(
  $: CheerioAPI,
  baseUrl: string,
  domain: string,
  config: {
    includePatterns: string[];
    excludePatterns: string[];
  }
): ExtractedLink[] {
  const seen = new Set<string>();
  const results: ExtractedLink[] = [];

  let baseDomain: string;
  try {
    baseDomain = new URL(domain).hostname;
  } catch {
    baseDomain = domain;
  }

  $("a[href]").each((_i, el) => {
    const rawHref = $(el).attr("href")?.trim();
    if (!rawHref) return;

    // Skip non-http schemes
    if (SKIP_SCHEMES.some((s) => rawHref.startsWith(s))) return;

    // Resolve relative URLs
    let resolved: URL;
    try {
      resolved = new URL(rawHref, baseUrl);
    } catch {
      return;
    }

    // Strip fragment
    resolved.hash = "";
    const href = resolved.toString();

    // Deduplicate
    if (seen.has(href)) return;
    seen.add(href);

    // Apply include/exclude patterns
    if (config.includePatterns.length > 0) {
      const included = config.includePatterns.some((p) => {
        try { return new RegExp(p).test(href); } catch { return false; }
      });
      if (!included) return;
    }
    if (config.excludePatterns.length > 0) {
      const excluded = config.excludePatterns.some((p) => {
        try { return new RegExp(p).test(href); } catch { return false; }
      });
      if (excluded) return;
    }

    const isExternal = resolved.hostname !== baseDomain;
    const text = $(el).text().trim().slice(0, 200);

    results.push({ href, text, isExternal });
  });

  return results;
}
