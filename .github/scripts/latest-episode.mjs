// Keeps the Latest Episode spot on tooomuchmoxie.com on the newest podcast episode.
// Reads the channel's public feed, picks the newest full episode, and rewrites the
// block between the latest-episode markers in index.html. No packages needed.
//
// How it decides what counts as an episode:
//   - the title says "Full Episode", "Episode", "Ep. 12" or "Ep 12"
//   - and it is not a Short (YouTube answers /shorts/ID directly only for Shorts)
//   - and the title is not a music video, a Moxie Mae Take, a clip, a trailer or a teaser
// If nothing in the feed passes, the page is left as it is.
import { readFile, writeFile } from 'node:fs/promises';

const CHANNEL = 'UCeSMZ3FCAj6o779u-AHVpQg';
const FEED = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`;
const PAGE = process.env.PAGE || 'index.html';
const DATA = process.env.DATA || 'assets/data/latest-episode.json';

export const IS_EPISODE = /\bfull episode\b|\bepisode\b|\bep\.?\s*#?\d+/i;
export const NOT_EPISODE = /music video|official video|lyric|visualizer|freestyle|\btake\s*#|#shorts?\b|\bclip\b|trailer|teaser|preview/i;

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function parseFeed(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1],
    title: decode((e.match(/<title>([^<]*)<\/title>/) || [, ''])[1]).trim(),
    published: (e.match(/<published>([^<]+)<\/published>/) || [])[1],
    link: (e.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || '',
  })).filter((v) => v.id && /^[\w-]{11}$/.test(v.id));
}

async function isShort(v) {
  if (v.link.includes('/shorts/')) return true;
  try {
    const r = await fetch(`https://www.youtube.com/shorts/${v.id}`, { method: 'HEAD', redirect: 'manual' });
    return r.status === 200;
  } catch { return false; }
}

export function block(v) {
  const t = esc(v.title);
  return `<!-- latest-episode:start -->
    <div class="feature reveal" id="newest-episode">
      <a class="yt" href="https://www.youtube.com/watch?v=${v.id}" data-yt="${v.id}" data-title="${t}" style="background-image:url('https://i.ytimg.com/vi/${v.id}/hqdefault.jpg')" aria-label="Play: ${t}"><span class="play" aria-hidden="true"></span></a>
      <div class="f-body"><span class="f-kicker">Newest full episode</span><h3>${t}</h3><p>Straight from the channel. This spot moves to each new episode on its own.</p></div>
    </div>
    <!-- latest-episode:end -->`;
}

export async function pick(videos, shortCheck = isShort) {
  for (const v of videos) {
    if (!IS_EPISODE.test(v.title) || NOT_EPISODE.test(v.title)) continue;
    if (await shortCheck(v)) continue;
    return v;
  }
  return null;
}

async function main() {
  const xml = process.env.FEED_FILE ? await readFile(process.env.FEED_FILE, 'utf8') : await (await fetch(FEED)).text();
  const videos = parseFeed(xml).sort((a, b) => (b.published || '').localeCompare(a.published || ''));
  const v = await pick(videos, process.env.FEED_FILE ? async (x) => x.link.includes('/shorts/') : isShort);
  if (!v) { console.log('No episode found in the feed; page left as it is.'); return; }
  const html = await readFile(PAGE, 'utf8');
  const re = /<!-- latest-episode:start -->[\s\S]*?<!-- latest-episode:end -->/;
  if (!re.test(html)) throw new Error('latest-episode markers missing in ' + PAGE);
  const next = html.replace(re, block(v));
  if (next === html) { console.log('Already showing', v.id); return; }
  await writeFile(PAGE, next);
  await writeFile(DATA, JSON.stringify({ id: v.id, title: v.title, published: v.published }, null, 2) + '\n');
  console.log('Now showing', v.id, v.title);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
