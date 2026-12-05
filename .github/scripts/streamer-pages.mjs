// Builds a page for every streamer who chose to be listed publicly (the /showcase list),
// so shabytkzdon.com/<login>/ answers 200 with its own title for search engines,
// and rewrites sitemap.xml. Run by .github/workflows/streamer-pages.yml.
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://shabytkzdon.com';
const API = 'https://shabyt-api.timabektimabekk.workers.dev';
const STATIC = ['kaspi-donat', 'halyk-donat', 'freedom-donat', 'tiktok-donat', 'kak-podklyuchit-donat', 'streamers'];
const MANIFEST = '.streamer-pages.json';
const LOGIN_RE = /^[\p{L}\p{N}_.-]{3,24}$/u;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const before = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : [];

const res = await fetch(API + '/showcase', { headers: { 'User-Agent': 'shabyt-site-build' } });
if (!res.ok) throw new Error('showcase answered ' + res.status);
const list = (await res.json()).streamers || [];
const tpl = fs.readFileSync('404.html', 'utf8');

const made = [];
for (const s of list) {
  const nick = String(s.nick || '');
  if (!LOGIN_RE.test(nick) || made.includes(nick)) continue;
  if (fs.existsSync(nick) && !before.includes(nick)) continue; // a real file or folder of the site
  const name = String(s.name || nick).replace(/[<>]/g, '').trim() || nick;
  const where = s.platform ? ` в ${s.platform}` : '';
  const title = `Донат для ${name} через Kaspi, Halyk, Freedom — Шабыт`;
  const desc = `Поддержите ${name} донатом: переведите через Kaspi, Halyk или Freedom — ваше имя и сообщение появятся на стриме${where}.`;
  const url = `${SITE}/${encodeURIComponent(nick)}/`;
  const html = tpl
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`)
    .replace('</head>', `<link rel="canonical" href="${url}">\n<meta property="og:type" content="website">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(desc)}">\n<meta property="og:url" content="${url}">\n<meta property="og:image" content="${SITE}/og.jpg">\n</head>`);
  fs.mkdirSync(nick, { recursive: true });
  fs.writeFileSync(path.join(nick, 'index.html'), html);
  made.push(nick);
}
// streamers who left the public list lose their generated page (only folders this script made)
for (const d of before) if (!made.includes(d) && LOGIN_RE.test(d)) fs.rmSync(d, { recursive: true, force: true });
made.sort();
fs.writeFileSync(MANIFEST, JSON.stringify(made, null, 1) + '\n');

const urls = [[`${SITE}/`, '1.0'], ...STATIC.map(s => [`${SITE}/${s}/`, '0.8']), ...made.map(n => [`${SITE}/${encodeURIComponent(n)}/`, '0.5'])];
fs.writeFileSync('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map(([u, p]) => `  <url><loc>${u}</loc><priority>${p}</priority></url>`).join('\n') + '\n</urlset>\n');
console.log(`pages: ${made.length} (${made.join(', ')})`);
