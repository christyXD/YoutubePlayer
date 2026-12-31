// Relève les vraies basses des morceaux de la playlist, pour que le site réagisse au son même sur une télé.
// Ouvre une page dans ton navigateur : elle analyse tes fichiers audio, ou écoute la playlist. Seuls les moments et les niveaux
// sont gardés, dans beats/, jamais le son.      node tools/learn.mjs [--rate 2] [--port 5195] [--quiet]
// Tout seul : node tools/learn.mjs --auto télécharge les sons qui manquent, les relève, puis met en ligne une fois à la fin.
import { exec, execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), LIST = 'PLCcjOTIExeaI';
const LAG = .075, FILE_LAG = .04;      // secondes entre un son et sa mesure : l'analyse, et la capture ; en double vitesse, deux fois plus de morceau
const words = process.argv.slice(2), option = (name, or) => { const at = words.indexOf(`--${name}`); return at < 0 ? or : words[at + 1]; };
const rate = +option('rate', 2), port = +option('port', words.includes('--auto') ? 5196 : 5195), out = path.join(ROOT, option('out', 'beats'));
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

const playlist = () => fetch(`${option('site', SITE)}/api/list?list=${LIST}`).then(answer => (answer.ok ? answer.json() : [])).catch(() => []);

// Le mode automatique. Les sons restent dans la musique du PC, leur nom porte le code YouTube entre crochets.
const MUSIC = option('music', path.join(os.homedir(), 'Music', 'NY2027'));
const DLP = path.join(os.homedir(), 'ghostink', 'node_modules', 'yt-dlp-exec', 'bin', 'yt-dlp.exe');
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(one => fs.existsSync(one));
const sounds = () => Object.fromEntries((fs.existsSync(MUSIC) ? fs.readdirSync(MUSIC) : []).map(name => [name.match(/\[([\w-]{11})\]\.(?:m4a|webm|mp3|opus|ogg|wav|mp4)$/)?.[1], path.join(MUSIC, name)]).filter(([id]) => id));
let todo = [], finished = () => {};
const wait = (file, args, stdio) => new Promise(done => spawn(file, args, { stdio }).on('error', () => done(-1)).on('close', done));

async function auto() {
  if (!words.includes('--no-download')) {
    if (!fs.existsSync(DLP)) { console.log(`yt-dlp est introuvable : ${DLP}`); return 1; }
    console.log('1/3  Téléchargement des sons qui manquent');
    // La liste lue par le site : yt-dlp ne voit pas toujours les derniers ajouts. Sans elle, toute la playlist.
    const listed = await playlist(), here = sounds(), missing = listed.filter(({ id }) => !here[id]).map(({ id }) => `https://www.youtube.com/watch?v=${id}`);
    const code = listed.length && !missing.length ? 0 : await wait(DLP, ['--js-runtimes', 'node', '--no-warnings', '-f', 'ba[ext=m4a]/ba', '--download-archive', path.join(MUSIC, 'deja-pris.txt'), '-o', path.join(MUSIC, '%(title)s [%(id)s].%(ext)s'), ...(missing.length ? missing : [`https://www.youtube.com/playlist?list=${LIST}`])], 'inherit');
    if (code) console.log("Un son au moins n'a pas pu être téléchargé : on continue avec les autres.");
  }
  const done = new Set(have());
  todo = Object.keys(sounds()).filter(id => !done.has(id));
  console.log(`2/3  Relevé des basses : ${todo.length} à faire`);
  if (todo.length) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'releve-'));
    const browser = spawn(EDGE, ['--headless=new', '--no-first-run', '--mute-audio', `--user-data-dir=${profile}`, `http://localhost:${port}/tools/auto.html`], { stdio: 'ignore' });
    const ok = await Promise.race([new Promise(go => { finished = () => go(true); }), new Promise(go => browser.on('error', () => go(false)).on('close', () => go(false))), new Promise(go => setTimeout(go, 60000 + todo.length * 30000, false))]);
    const closed = new Promise(go => browser.on('close', go));
    browser.kill();
    await Promise.race([closed, new Promise(go => setTimeout(go, 3000))]);
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* encore ouvert : Windows le nettoiera */ }
    if (!ok) console.log("Le relevé s'est arrêté avant la fin : relance le script pour le reste.");
  }
  if (words.includes('--no-publish')) return 0;
  if (!await waiting().catch(() => true)) { console.log('3/3  Rien de nouveau à mettre en ligne'); return 0; }
  const { ok, said } = await publish();
  console.log(`3/3  ${said}`);
  console.log(`${have().length} morceaux ont leurs vraies basses`);
  return ok ? 0 : 1;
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
  if (pathname === '/list') return tell(await playlist());
  const own = request.method === 'POST' && request.headers.origin === `http://localhost:${port}`;
  if (pathname === '/todo') return tell(todo);
  if (pathname === '/finished' && own) { finished(); return tell({}); }
  if (pathname.startsWith('/audio/')) {
    const sound = sounds()[pathname.slice(7)];
    return sound ? fs.createReadStream(sound).pipe(response) : response.writeHead(404).end();
  }
  if (pathname === '/publish' && own) return tell(await publish());
  if (pathname === '/done' && own) {
    let body = '';
    for await (const part of request) body += part;
    const sheet = JSON.parse(body), answer = save(sheet), sound = sounds()[sheet.id];
    console.log(sound ? `     ${path.basename(sound).replace(/ \[[\w-]{11}\]\.\w+$/, '')} : ${answer.said}` : answer.said);
    return tell(answer);
  }
  const file = path.join(ROOT, path.normalize(pathname));
  if (!file.startsWith(path.normalize(ROOT)) || !TYPES[path.extname(file)] || !fs.existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-store' }).end(fs.readFileSync(file));
}).on('error', () => { console.log('Le relevé tourne déjà dans une autre fenêtre.'); process.exit(1); }).listen(port, '127.0.0.1', async () => {
  if (words.includes('--auto')) return process.exit(await auto());
  const page = `http://localhost:${port}/tools/learn.html`;
  console.log(`Page ouverte : ${page}\nCtrl+C pour finir.`);
  if (!words.includes('--quiet')) exec(process.platform === 'win32' ? `start "" "${page}"` : `open "${page}"`);
});
