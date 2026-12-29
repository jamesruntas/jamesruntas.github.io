// Refreshes src/data/music.json with all-time stats from Last.fm.
//
//   LASTFM_API_KEY=... node scripts/update-music.mjs
//
// The file is only replaced once every request has succeeded.
import { readFile, writeFile } from 'node:fs/promises';

const FILE = new URL('../src/data/music.json', import.meta.url);
const API = process.env.LASTFM_API_URL || 'https://ws.audioscrobbler.com/2.0/';
// Last.fm's grey star, sent when it has no album cover.
const NO_COVER = '2a96cbd8b46e442fc41c2b86b821562f';

const apiKey = process.env.LASTFM_API_KEY;
if (!apiKey) {
  console.error('Set LASTFM_API_KEY (https://www.last.fm/api/accounts).');
  process.exit(1);
}
const old = JSON.parse(await readFile(FILE, 'utf8'));
const username = process.env.LASTFM_USERNAME || old.username;

async function get(method, params = {}) {
  const query = new URLSearchParams({ method, user: username, api_key: apiKey, format: 'json', ...params });
  const res = await fetch(`${API}?${query}`, { signal: AbortSignal.timeout(20_000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(`${method}: ${data.message ?? `HTTP ${res.status}`}`);
  return data;
}

const top = (method, limit) => get(method, { period: 'overall', limit: String(limit) });

function list(items, method) {
  if (!Array.isArray(items) || items.length === 0) throw new Error(`${method}: empty response`);
  return items;
}

function cover(images) {
  const url = images?.find(i => i.size === 'large')?.['#text'];
  return url && !url.includes(NO_COVER) ? url : null;
}

try {
  const [info, tracks, artists, albums] = await Promise.all([
    get('user.getinfo'),
    top('user.gettoptracks', 200),
    top('user.gettopartists', 25),
    top('user.gettopalbums', 50),
  ]);

  const topTracks200 = list(tracks.toptracks?.track, 'user.gettoptracks')
    .map(t => ({ name: t.name, artist: t.artist.name, playcount: Number(t.playcount) }));

  const data = {
    generatedAt: new Date().toISOString(),
    username,
    scrobbles: Number(info.user.playcount),
    topTracks: topTracks200.slice(0, 25),
    topTracks200,
    topArtists: list(artists.topartists?.artist, 'user.gettopartists')
      .map(a => ({ name: a.name, playcount: Number(a.playcount) })),
    topAlbums: list(albums.topalbums?.album, 'user.gettopalbums')
      .map(a => ({ name: a.name, artist: a.artist.name, image: cover(a.image), playcount: Number(a.playcount) })),
  };

  await writeFile(FILE, JSON.stringify(data, null, 2) + '\n');
  console.log(`Updated: ${old.scrobbles} -> ${data.scrobbles} scrobbles.`);
} catch (err) {
  console.error(`Last.fm update failed, music.json unchanged. ${err.message}`);
  process.exit(1);
}
