// Keeps the Latest Episode spot on tooomuchmoxie.com on the newest podcast episode.
//
// The source is the channel's YouTube Podcast playlist (the "Podcasts" tab), so every
// episode added to the podcast counts, whatever its title says. Shorts are skipped.
//
// How it reads the playlist, in order:
//   1. the playlist's public feed (has publish dates), tried three times
//   2. the playlist's public page, newest first as YouTube shows it
// To stay safe if YouTube ever reorders the page, it only moves to an episode it has
// never seen in the playlist before. If nothing can be read, the page is left as it is.
//
// It also keeps the "Everything new on the channel" grid on the channel's six newest
// uploads, read from the channel's feed (with dates), or its Videos tab if the feed fails.
//
// Test switches: FEED_FILE or PAGE_FILE read a saved copy instead of YouTube
// (CHANNEL_FEED_FILE or CHANNEL_PAGE_FILE for the channel grid);
// DRY_RUN=1 prints what it found and writes nothing.
import { readFile, writeFile } from 'node:fs/promises';

export const PLAYLIST = 'PL4uqgc36_GwneqTIEeBaUOeS9V9-GT8d5';
const FEED = `https://www.youtube.com/feeds/videos.xml?playlist_id=${PLAYLIST}`;
const LIST_PAGE = `https://www.youtube.com/playlist?list=${PLAYLIST}`;
export const CHANNEL = 'UCeSMZ3FCAj6o779u-AHVpQg';
const CHANNEL_FEED = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`;
const CHANNEL_PAGE = `https://www.youtube.com/channel/${CHANNEL}/videos`;
const SHOW = 6;
const PAGE = process.env.PAGE || 'index.html';
const DATA = process.env.DATA || 'assets/data/latest-episode.json';
const DRY = !!process.env.DRY_RUN;
const HEADERS = {
  'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  'accept-language': 'en-US,en;q=0.9',
  cookie: 'CONSENT=YES+cb; SOCS=CAI',
};
const ID = /^[\w-]{11}$/;

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function parseFeed(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: (e.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1],
    title: decode((e.match(/<title>([^<]*)<\/title>/) || [, ''])[1]).trim(),
    published: (e.match(/<published>([^<]+)<\/published>/) || [])[1] || null,
    link: (e.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || '',
  })).filter((v) => v.id && ID.test(v.id))
    .sort((a, b) => (b.published || '').localeCompare(a.published || ''));
}

const text = (t) => !t ? '' : typeof t === 'string' ? t : t.simpleText || t.content || (t.runs || []).map((r) => r.text).join('');

// Pulls the videos out of a playlist page, in the order the page shows them.
export function parsePage(html) {
  const m = html.match(/ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
  if (!m) return [];
  let data; try { data = JSON.parse(m[1]); } catch { return []; }
  const out = []; const seen = new Set();
  const add = (id, title) => { if (ID.test(id || '') && !seen.has(id)) { seen.add(id); out.push({ id, title: (title || '').trim(), published: null, link: '' }); } };
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (o.playlistVideoRenderer) { const r = o.playlistVideoRenderer; if (r.isPlayable !== false) add(r.videoId, text(r.title)); return; }
    if (o.videoRenderer) { const r = o.videoRenderer; add(r.videoId, text(r.title)); return; }
    if (o.playlistPanelVideoRenderer) { const r = o.playlistPanelVideoRenderer; add(r.videoId, text(r.title)); return; }
    if (o.lockupViewModel) {
      const r = o.lockupViewModel;
      if (!r.contentType || /VIDEO|PODCAST|EPISODE/.test(r.contentType)) add(r.contentId, text(r.metadata?.lockupMetadataViewModel?.title));
      return;
    }
    for (const k in o) walk(o[k]);
  })(data);
  return out.filter((v) => v.title);
}

async function get(url, tries) {
  for (let i = 1; i <= tries; i++) {
    try {
      const r = await fetch(url, { headers: HEADERS });
      if (r.ok) return await r.text();
      console.log(`${url} answered ${r.status} (try ${i})`);
    } catch (e) { console.log(`${url} failed: ${e.message} (try ${i})`); }
    if (i < tries) await sleep(5000 * i);
  }
  return null;
}

async function isShort(v) {
  if (v.link.includes('/shorts/')) return true;
  try {
    const r = await fetch(`https://www.youtube.com/shorts/${v.id}`, { method: 'HEAD', redirect: 'manual', headers: HEADERS });
    return r.status === 200;
  } catch { return false; }
}

export function block(v) {
  const t = esc(v.title);
  return `<!-- latest-episode:start -->
    <div class="feature reveal" id="newest-episode">
      <a class="yt" href="https://www.youtube.com/watch?v=${v.id}" data-yt="${v.id}" data-title="${t}" style="background-image:url('https://i.ytimg.com/vi/${v.id}/hqdefault.jpg')" aria-label="Play: ${t}"><span class="play" aria-hidden="true"></span></a>
      <div class="f-body"><span class="f-kicker">Newest episode</span><h3>${t}</h3><p>Straight from the podcast. This spot moves to each new episode on its own.</p></div>
    </div>
    <!-- latest-episode:end -->`;
}

// Picks the newest episode that is not a Short and that the site has not shown or
// seen before. Returns null when nothing new is there.
export async function pick(videos, state, shortCheck = isShort) {
  const known = new Set(state.seen || []);
  for (const v of videos) {
    if (v.id === state.id) return null;           // the newest is already on the site
    if (known.has(v.id)) continue;                 // an older one, out of order
    if (await shortCheck(v)) continue;
    return v;
  }
  return null;
}

async function readList() {
  if (process.env.FEED_FILE) return { from: 'feed file', videos: parseFeed(await readFile(process.env.FEED_FILE, 'utf8')) };
  if (process.env.PAGE_FILE) return { from: 'page file', videos: parsePage(await readFile(process.env.PAGE_FILE, 'utf8')) };
  const xml = await get(FEED, 3);
  const fromFeed = xml ? parseFeed(xml) : [];
  if (fromFeed.length) return { from: 'feed', videos: fromFeed };
  const html = await get(LIST_PAGE, 2);
  return { from: 'playlist page', videos: html ? parsePage(html) : [] };
}

async function updateEpisode() {
  const state = JSON.parse(await readFile(DATA, 'utf8').catch(() => '{}'));
  const { from, videos } = await readList();
  console.log(`Read ${videos.length} episodes from the ${from}.`);
  videos.slice(0, 5).forEach((v, i) => console.log(`  ${i + 1}. ${v.id} ${v.title}${v.published ? ' (' + v.published + ')' : ''}`));
  if (!videos.length) { console.log('Could not read the podcast playlist; page left as it is.'); return; }

  // First run with a playlist in hand: remember everything already in it, so only
  // episodes added from now on can move the spot.
  if (!state.seen) state.seen = videos.map((v) => v.id).filter((id) => id !== videos[0].id || id === state.id);

  const v = await pick(videos, state, process.env.FEED_FILE || process.env.PAGE_FILE ? async (x) => x.link.includes('/shorts/') : isShort);
  const seen = [...new Set([...(state.seen || []), ...videos.map((x) => x.id)])].slice(-500);
  if (!v) {
    console.log('No new episode; still showing', state.id);
    if (!DRY && seen.length !== (state.seenCount || 0)) await writeFile(DATA, JSON.stringify({ ...state, seen, seenCount: seen.length }, null, 2) + '\n');
    return;
  }
  console.log('New episode:', v.id, v.title);
  if (DRY) return;
  const html = await readFile(PAGE, 'utf8');
  const re = /<!-- latest-episode:start -->[\s\S]*?<!-- latest-episode:end -->/;
  if (!re.test(html)) throw new Error('latest-episode markers missing in ' + PAGE);
  await writeFile(PAGE, html.replace(re, () => block(v)));
  await writeFile(DATA, JSON.stringify({ id: v.id, title: v.title, published: v.published, seen, seenCount: seen.length }, null, 2) + '\n');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };

export function grid(videos) {
  const cards = videos.slice(0, SHOW).map((v) => {
    const t = esc(v.title);
    const when = v.published ? `<span>${day(v.published)}</span>` : '';
    return `        <a class="thumb" href="https://www.youtube.com/watch?v=${v.id}" target="_blank" rel="noopener"><span class="thumb-img" style="background-image:url('https://i.ytimg.com/vi/${v.id}/hqdefault.jpg')" aria-hidden="true"></span><span class="thumb-body"><b>${t}</b>${when}</span></a>`;
  }).join('\n');
  return `<!-- channel-new:start -->
      <div class="thumbs channel-grid">
${cards}
      </div>
      <!-- channel-new:end -->`;
}

async function readUploads() {
  if (process.env.CHANNEL_FEED_FILE) return { from: 'channel feed file', videos: parseFeed(await readFile(process.env.CHANNEL_FEED_FILE, 'utf8')) };
  if (process.env.CHANNEL_PAGE_FILE) return { from: 'channel page file', videos: parsePage(await readFile(process.env.CHANNEL_PAGE_FILE, 'utf8')) };
  if (process.env.FEED_FILE || process.env.PAGE_FILE) return { from: 'nothing (test run)', videos: [] };
  const xml = await get(CHANNEL_FEED, 3);
  const fromFeed = xml ? parseFeed(xml) : [];
  if (fromFeed.length) return { from: 'channel feed', videos: fromFeed };
  const html = await get(CHANNEL_PAGE, 2);
  return { from: 'channel Videos tab', videos: html ? parsePage(html) : [] };
}

async function updateChannelGrid() {
  const { from, videos } = await readUploads();
  console.log(`Channel grid: read ${videos.length} uploads from the ${from}.`);
  videos.slice(0, SHOW).forEach((v, i) => console.log(`  ${i + 1}. ${v.id} ${v.title}${v.published ? ' (' + v.published + ')' : ''}`));
  if (!videos.length) { console.log('Channel grid left as it is.'); return; }
  const html = await readFile(PAGE, 'utf8');
  const re = /<!-- channel-new:start -->[\s\S]*?<!-- channel-new:end -->/;
  if (!re.test(html)) { console.log('channel-new markers missing; grid skipped.'); return; }
  const next = html.replace(re, () => grid(videos));
  if (next === html) { console.log('Channel grid already current.'); return; }
  if (DRY) { console.log('Channel grid would change (dry run).'); return; }
  await writeFile(PAGE, next);
  console.log('Channel grid updated.');
}

async function main() {
  await updateEpisode();
  await updateChannelGrid();
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
