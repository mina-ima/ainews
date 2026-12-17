export const dynamic = "force-dynamic";

const BASE = "https://ainews-eight-theta.vercel.app";
const MAX_EPISODES = 7;

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]!);
}

export function buildFeed(releases: unknown): string | null {
  if (!Array.isArray(releases)) return null;
  const episodes: { date: string; published: string; url: string; size: number }[] = [];
  for (const release of releases) {
    if (!release || typeof release !== "object" || release.draft !== false || release.prerelease !== false || typeof release.tag_name !== "string") continue;
    const match = /^news-(\d{4}-\d{2}-\d{2})$/.exec(release.tag_name);
    if (!match || typeof release.published_at !== "string" || !Number.isFinite(Date.parse(release.published_at)) || !Array.isArray(release.assets)) continue;
    const date = match[1];
    const url = `https://github.com/mina-ima/ainews/releases/download/news-${date}/${date}.mp3`;
    const asset = release.assets.find((item: unknown) => item && typeof item === "object" && "name" in item && item.name === `${date}.mp3` && "size" in item && typeof item.size === "number" && Number.isSafeInteger(item.size) && item.size > 0 && "browser_download_url" in item && item.browser_download_url === url);
    if (asset && !episodes.some((episode) => episode.date === date)) episodes.push({ date, published: release.published_at, url, size: asset.size });
  }
  episodes.sort((a, b) => b.date.localeCompare(a.date));
  if (!episodes.length) return null;
  const e = escapeXml;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="${e("2.0")}" xmlns:itunes="${e("http://www.itunes.com/dtds/podcast-1.0.dtd")}" xmlns:atom="${e("http://www.w3.org/2005/Atom")}">
<channel>
<title>${e("AI Daily News")}</title>
<link>${e(`${BASE}/`)}</link>
<description>${e("AI・テクノロジー・製造業界のニュースを毎朝自動で要約した音声番組")}</description>
<language>${e("ja")}</language>
<atom:link href="${e(`${BASE}/podcast.xml`)}" rel="${e("self")}" type="${e("application/rss+xml")}" />
<itunes:author>${e("AI Daily News")}</itunes:author>
<itunes:explicit>${e("false")}</itunes:explicit>
<itunes:category text="${e("Technology")}" />
<itunes:image href="${e(`${BASE}/podcast-artwork.png`)}" />
${episodes.slice(0, MAX_EPISODES).map(({ date, published, url, size }) => `<item>
<title>${e(`AI Daily News ${date}`)}</title>
<link>${e(`${BASE}/articles/${date}`)}</link>
<description>${e(`${date} のAI・テクノロジーニュース`)}</description>
<pubDate>${e(new Date(published).toUTCString())}</pubDate>
<guid isPermaLink="${e("false")}">${e(`ainews-${date}`)}</guid>
<enclosure url="${e(url)}" length="${e(String(size))}" type="${e("audio/mpeg")}" />
</item>`).join("\n")}
</channel>
</rss>`;
}

export async function GET() {
  try {
    const response = await fetch("https://api.github.com/repos/mina-ima/ainews/releases?per_page=30", {
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json", "User-Agent": "ainews-podcast" },
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) {
      const feed = buildFeed(await response.json());
      if (feed) return new Response(feed, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400" } });
    }
  } catch {
    // Return a temporary failure for network, timeout, or JSON errors.
  }
  return new Response("Podcast feed unavailable", { status: 503, headers: { "Retry-After": "600", "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
}
