// Relève les vraies basses des morceaux de la playlist, pour que le site réagisse au son même sur une télé.
// Ouvre une page dans ton navigateur : elle analyse tes fichiers audio, ou écoute la playlist. Seuls les moments et les niveaux
// sont gardés, dans beats/, jamais le son.      node tools/learn.mjs [--rate 2] [--port 5195] [--quiet]
import { exec, execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), LIST = 'PLCcjOTIExeaI';
const LAG = .075, FILE_LAG = .04;      // secondes entre un son et sa mesure : l'analyse, et la capture ; en double vitesse, deux fois plus de morceau
const words = process.argv.slice(2), option = (name, or) => { const at = words.indexOf(`--${name}`); return at < 0 ? or : words[at + 1]; };
const rate = +option('rate', 2), port = +option('port', 5195), out = path.join(ROOT, option('out', 'beats'));
fs.mkdirSync(out, { recursive: true });
const SITE = 'https://youtubeplayer-lovat.vercel.app';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript' };
const have = () => fs.readdirSync(out).filter(name => name !== 'index.json' && name.endsWith('.json')).map(name => name.slice(0, -5)).sort();

// Les niveaux : sept chiffres hexadécimaux par dixième de seconde.
function save({ id, why, seconds, hits, beats, rows, step, rate, file }) {
  if (!/^[\w-]{11}$/.test(id)) return { ok: false, said: 'morceau inconnu' };
  const heard = rows.filter(Boolean).length * step;
  if (why !== 'fini' || heard < seconds * .9 - 2) return { ok: false, said: `${why}, ${Math.round(heard)} s entendues sur ${Math.round(seconds)}` };
  const late = file ? FILE_LAG : LAG * rate, shift = Math.round(late / step), full = [];
  for (let i = 0; i < rows.length; i++) full.push(rows[i] ?? full.at(-1) ?? Array(7).fill(0));
  const tempo = beats.map(([at, bpm, phase]) => {
    let real = bpm / rate;
    while (real < 80) { real *= 2; phase *= 2; }
    return [+Math.max(0, at - late).toFixed(2), +real.toFixed(1), +(phase % 1).toFixed(2)];
  }).filter((_, i) => i % 2 === 0);
  fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ hits: hits.map(([at, force]) => [+Math.max(0, at - late).toFixed(2), force]), beats: tempo, step,
    levels: full.slice(shift).map(row => row.map(n => Math.min(15, Math.round(n * 15)).toString(16)).join('')).join('') }));
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(have()));
  return { ok: true, said: `${hits.length} basses, ${tempo.at(-1)?.[1] ?? '?'} BPM` };
}

// Seul le dossier des relevés est envoyé.
const git = (...args) => new Promise((done, fail) => execFile('git', args, { cwd: ROOT }, (error, text) => (error ? fail(error) : done(text.trim()))));
const waiting = async () => !!(await git('status', '--porcelain', '--', 'beats')) || !!(await git('log', '--oneline', '@{u}..HEAD', '--', 'beats'));
async function publish() {
  try {
    if (await git('status', '--porcelain', '--', 'beats')) {
      await git('add', '--', 'beats');
      await git('commit', '-m', 'Add the real bass hits of new songs', '--', 'beats');
    }
    await git('push', 'origin', 'HEAD:main');
    return { ok: true, said: 'En ligne dans une minute environ' };
  } catch { return { ok: false, said: "L'envoi n'est pas passé : vérifie Internet et réessaie" }; }
}

http.createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://x'), tell = value => { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(value)); };
  if (request.headers.host !== `localhost:${port}`) return response.writeHead(403).end();
  if (pathname === '/setup') return tell({ list: LIST, rate, have: have(), fresh: await waiting().catch(() => false) });
  if (pathname === '/list') return tell(await fetch(`${option('site', SITE)}/api/list?list=${LIST}`).then(answer => (answer.ok ? answer.json() : [])).catch(() => []));
  const own = request.method === 'POST' && request.headers.origin === `http://localhost:${port}`;
  if (pathname === '/publish' && own) return tell(await publish());
  if (pathname === '/done' && own) {
    let body = '';
    for await (const part of request) body += part;
    const answer = save(JSON.parse(body));
    console.log(answer.said);
    return tell(answer);
  }
  const file = path.join(ROOT, path.normalize(pathname));
  if (!file.startsWith(path.normalize(ROOT)) || !TYPES[path.extname(file)] || !fs.existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-store' }).end(fs.readFileSync(file));
}).listen(port, '127.0.0.1', () => {
  const page = `http://localhost:${port}/tools/learn.html`;
  console.log(`Page ouverte : ${page}\nCtrl+C pour finir.`);
  if (!words.includes('--quiet')) exec(process.platform === 'win32' ? `start "" "${page}"` : `open "${page}"`);
});
