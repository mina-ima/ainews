import assert from "node:assert/strict";
// @ts-expect-error Node requires the .ts extension for type stripping.
import { buildFeed, escapeXml } from "../src/app/podcast.xml/route.ts";

const release = (date: string) => ({
  draft: false, prerelease: false, tag_name: `news-${date}`, published_at: `${date}T12:00:00Z`,
  assets: [{ name: `${date}.mp3`, size: 123, browser_download_url: `https://github.com/mina-ima/ainews/releases/download/news-${date}/${date}.mp3` }],
});
const invalid = [
  { ...release("2026-01-20"), assets: [{ ...release("2026-01-20").assets[0], size: 0 }] },
  { ...release("2026-01-21"), draft: true },
  { ...release("2026-01-22"), prerelease: true },
  { ...release("2026-01-23"), assets: release("2026-01-24").assets },
  { ...release("2026-01-25"), assets: [{ ...release("2026-01-25").assets[0], browser_download_url: "https://example.com/audio.mp3" }] },
  { ...release("2026-01-26"), published_at: "invalid" },
];
assert.equal(buildFeed(invalid), null);
assert.equal(buildFeed({}), null);
const dates = Array.from({ length: 9 }, (_, i) => `2026-01-${String(i + 1).padStart(2, "0")}`);
const feed = buildFeed([...invalid, ...dates.map(release), release(dates[8])]);
assert.ok(feed);
const titles = [...feed.matchAll(/<title>AI Daily News (\d{4}-\d{2}-\d{2})<\/title>/g)].map((match) => match[1]);
assert.deepEqual(titles, dates.slice().reverse().slice(0, 7));
const guids = [...feed.matchAll(/<guid isPermaLink="false">([^<]+)<\/guid>/g)].map((match) => match[1]);
assert.equal(new Set(guids).size, 7);
assert.equal(escapeXml('title & < > " \''), 'title &amp; &lt; &gt; &quot; &apos;');
console.log("OK");
