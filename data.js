const root = new URL('../../', import.meta.url); // assets/rHASH/module.js -> site root
let gamesPromise;
let indexPromise;
let manifestPromise;
const chunks = new Map();
function pathUrl(path) { return new URL(path, root).toString(); }
async function readJson(path) {
    const r = await fetch(pathUrl('data/' + path), { cache: 'no-cache' });
    if (!r.ok)
        throw Error('Не удалось загрузить ' + path + ': HTTP ' + r.status);
    return r.json();
}
export function loadGames() { return gamesPromise || (gamesPromise = readJson('games.json').then(x => x.games)); }
export function loadDlcIndex() { return indexPromise || (indexPromise = readJson('dlc-index.json').then(x => x.items)); }
export async function loadDetail(id) {
    const m = await (manifestPromise || (manifestPromise = readJson('details-manifest.json')));
    const n = m.map[id];
    if (n === undefined)
        return null;
    if (!chunks.has(n))
        chunks.set(n, readJson(`details/chunk-${String(n).padStart(2, '0')}.json`).catch(e => { chunks.delete(n); throw e; }));
    return (await chunks.get(n)).games[id] || null;
}
