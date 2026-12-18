const EN = 'qwertyuiop[]asdfghjkl;\'zxcvbnm,.';
const RU = 'йцукенгшщзхъфывапролджэячсмитьбю';
function swap(s, a, b) { return [...s].map(c => { const i = a.indexOf(c); return i < 0 ? c : b[i]; }).join(''); }
export function normalized(s) { return (s || '').toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[®™©’`´]/g, '').replace(/[^a-zа-я0-9]+/g, ' ').trim().replace(/\s+/g, ' '); }
function compact(s) { return s.replace(/\s+/g, ''); }
export function variations(s) {
    const q = normalized(s);
    if (!q)
        return [];
    const variants = new Set([q, normalized(swap(q, EN, RU)), normalized(swap(q, RU, EN))]);
    for (const a of [...variants]) {
        if (/\b(fc|fifa)\b/.test(a)) {
            variants.add(a.replace(/\bfifa\b/g, 'fc'));
            variants.add(a.replace(/\bfc\b/g, 'fifa'));
        }
        if (/\bcod\b/.test(a))
            variants.add(a.replace(/\bcod\b/g, 'call of duty'));
        if (/\bgta\b/.test(a))
            variants.add(a.replace(/\bgta\b/g, 'grand theft auto'));
        if (/\bvi\b/.test(a))
            variants.add(a.replace(/\bvi\b/g, '6'));
    }
    return [...variants].filter(Boolean);
}
export function match(q, title, aliases) {
    const raw = normalized(title + ' ' + (Array.isArray(aliases) ? aliases.join(' ') : aliases));
    const small = compact(raw);
    return variations(q).some(v => raw.includes(v) || small.includes(compact(v)) || v.split(' ').every(w => raw.split(' ').some(token => token.startsWith(w))));
}
export function matchGame(g, q) { return match(q, g.title, g.aliases || []); }
