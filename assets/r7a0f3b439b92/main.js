import { loadGames, loadDlcIndex, loadDetail } from './data.js';
import { gameCard, dlcItem, esc } from './cards.js';
import { matchGame, match } from './search.js';
const configs = {
    catalog: { search: 'gameSearch', count: 'catalogCount' },
    preorders: { search: 'preorderSearch', count: '' },
    xbox360: { search: 'xbox360Search', count: 'xbox360Count' }
};
let games = [];
let active = 'catalog';
let onlyDiscount = false, legacyDiscount = false, coopOnly = false, newFirst = false, genre = 'all';
const PAGE = 36;
const shown = { catalog: 0, preorders: 0, xbox360: 0 };
const filtered = { catalog: [], preorders: [], xbox360: [] };
const observers = [];
const resultHosts = new Map();
let indexVersion = 0;
const searchTimers = new Map();
const gridOf = (id) => document.querySelector('#' + id + ' [data-playbox-lazy-grid]');
const text = (id) => (document.getElementById(id)?.value || '').trim();
function refreshCart() { window.PlayboxXboxRefreshButtons?.(); }
function isDisc(g) { return Object.values(g.prices).some(p => Boolean(p.old && p.current !== null && p.old > p.current)); }
function byTitle(a, b) { return a.order - b.order || a.id.localeCompare(b.id); }
function applyFilters(id) {
    const q = text(configs[id].search);
    let result = games.filter(g => id === 'xbox360' ? g.sourceSection === 'xbox360' : id === 'preorders' ? g.preorder && g.sourceSection !== 'xbox360' : !g.preorder && g.sourceSection !== 'xbox360');
    if (q)
        result = result.filter(g => matchGame(g, q));
    if (id === 'catalog') {
        if (onlyDiscount)
            result = result.filter(isDisc);
        if (coopOnly)
            result = result.filter(g => g.coop);
        if (genre !== 'all')
            result = result.filter(g => (g.genreKey || '').toLowerCase().split(/\s+/).includes(genre));
        if (newFirst)
            result.sort((a, b) => (b.year || 0) - (a.year || 0) || byTitle(a, b));
        else
            result.sort(byTitle);
    }
    else if (id === 'xbox360' && legacyDiscount)
        result = result.filter(isDisc);
    else
        result.sort(byTitle);
    return result;
}
function countLabel(id) { const el = document.getElementById(configs[id].count); if (el)
    el.textContent = `Найдено: ${filtered[id].length}`; }
function showMore(id) {
    const root = gridOf(id);
    if (!root)
        return;
    const list = filtered[id];
    const start = shown[id];
    if (start >= list.length)
        return;
    const frag = document.createDocumentFragment();
    for (let i = start; i < Math.min(start + PAGE, list.length); i++)
        frag.appendChild(gameCard(list[i]));
    root.appendChild(frag);
    shown[id] = Math.min(start + PAGE, list.length);
    refreshCart();
    const more = document.getElementById('load-more-' + id);
    if (more)
        more.hidden = shown[id] >= list.length;
}
function ensureLoadMore(id) {
    let btn = document.getElementById('load-more-' + id);
    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'load-more-' + id;
        btn.type = 'button';
        btn.className = 'filter-btn';
        btn.textContent = 'Показать ещё игры';
        btn.style.cssText = 'display:block;margin:20px auto;padding:10px 24px';
        gridOf(id)?.insertAdjacentElement('afterend', btn);
        btn.addEventListener('click', () => showMore(id));
        if ('IntersectionObserver' in window) {
            const obs = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting) && active === id)
                showMore(id); }, { rootMargin: '700px' });
            obs.observe(btn);
            observers.push(obs);
        }
    }
    return btn;
}
function render(id) {
    const root = gridOf(id);
    if (!root)
        return;
    filtered[id] = applyFilters(id);
    shown[id] = 0;
    root.replaceChildren();
    countLabel(id);
    const btn = ensureLoadMore(id);
    btn.hidden = !filtered[id].length;
    if (!filtered[id].length) {
        root.innerHTML = '<div class="filter-count">Ничего не найдено</div>';
    }
    else
        showMore(id);
    // DLC index is requested ONLY when search text exists.
    if (id === 'catalog' || id === 'preorders')
        scheduleDlc(id);
}
function debounceRender(id) { const prior = searchTimers.get(id); if (prior)
    clearTimeout(prior); searchTimers.set(id, setTimeout(() => render(id), 90)); }
function toggleButton(id, value) { const b = document.getElementById(id); if (!b)
    return; b.setAttribute('data-active', value ? '1' : '0'); b.classList.toggle('active', value); }
function setupFilters() {
    Object.entries(configs).forEach(([id, c]) => {
        const inp = document.getElementById(c.search);
        if (inp) {
            inp.addEventListener('input', () => debounceRender(id));
            inp.addEventListener('change', () => debounceRender(id));
        }
    });
    document.getElementById('twoPlayersFilter')?.addEventListener('click', () => { coopOnly = !coopOnly; toggleButton('twoPlayersFilter', coopOnly); render('catalog'); });
    document.getElementById('discountOnlyFilter')?.addEventListener('click', () => { onlyDiscount = !onlyDiscount; toggleButton('discountOnlyFilter', onlyDiscount); render('catalog'); });
    document.getElementById('newFirstFilter')?.addEventListener('click', () => { newFirst = !newFirst; toggleButton('newFirstFilter', newFirst); render('catalog'); });
    document.getElementById('xbox360DiscountFilter')?.addEventListener('click', () => { legacyDiscount = !legacyDiscount; toggleButton('xbox360DiscountFilter', legacyDiscount); render('xbox360'); });
    document.getElementById('genreFilter')?.addEventListener('change', e => { genre = e.target.value; render('catalog'); });
    document.getElementById('resetCatalogFilters')?.addEventListener('click', () => {
        onlyDiscount = false;
        coopOnly = false;
        newFirst = false;
        genre = 'all';
        ['twoPlayersFilter', 'discountOnlyFilter', 'newFirstFilter'].forEach(x => toggleButton(x, false));
        const e = document.getElementById('genreFilter');
        if (e)
            e.value = 'all';
        const q = document.getElementById('gameSearch');
        if (q)
            q.value = '';
        render('catalog');
    });
}
window.openSection = (id, button) => {
    if (!document.getElementById(id))
        return;
    active = id;
    document.querySelectorAll('.section').forEach(e => { e.classList.toggle('active', e.id === id); e.style.display = e.id === id ? 'block' : 'none'; });
    document.querySelectorAll('nav .nav-btn').forEach(e => e.classList.remove('active'));
    if (button)
        button.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'instant' });
    closeLandscapeMenu();
    document.body.classList.remove('playbox-filters-collapsed');
    requestAnimationFrame(updateStickyOffsets);
    if (configs[id] && shown[id] === 0)
        render(id);
};
window.openTab = (id, button) => {
    document.querySelectorAll('#subs .content').forEach(el => { el.classList.toggle('active', el.id === id); el.style.display = el.id === id ? 'block' : 'none'; });
    document.querySelectorAll('#subs .tab-btn').forEach(el => el.classList.toggle('active', el === button));
};
// Landscape phone popup is a real body-level drawer. Moving the original DOM
// nodes (rather than cloning them) preserves all filter/section handlers.
const landscapePhone = window.matchMedia('(orientation: landscape) and (max-height: 600px) and (max-width: 1200px) and (pointer: coarse)');
let landscapeNavMarker = null;
let landscapeFilterMarker = null;
let landscapeMovedFilter = null;
function updateLandscapeDrawerPosition() {
    const toolbar = document.getElementById('playboxLandscapeToolbar');
    const bottom = toolbar?.getBoundingClientRect().bottom || 44;
    document.documentElement.style.setProperty('--playbox-landscape-toolbar-bottom', Math.ceil(Math.max(0, bottom)) + 'px');
}
function closeLandscapeMenu() {
    const nav = document.getElementById('playboxXboxMainNav');
    if (landscapeNavMarker?.parentNode && nav)
        landscapeNavMarker.replaceWith(nav);
    if (landscapeFilterMarker?.parentNode && landscapeMovedFilter)
        landscapeFilterMarker.replaceWith(landscapeMovedFilter);
    landscapeNavMarker = null;
    landscapeFilterMarker = null;
    landscapeMovedFilter = null;
    document.body.classList.remove('playbox-landscape-menu-open');
    document.getElementById('playboxLandscapeToggle')?.setAttribute('aria-expanded', 'false');
    updateLandscapeDrawerPosition();
}
function setupLandscapeMenu() {
    const toggle = document.getElementById('playboxLandscapeToggle');
    const backdrop = document.getElementById('playboxLandscapeBackdrop');
    const drawer = document.getElementById('playboxLandscapeDrawer');
    toggle?.addEventListener('click', () => {
        if (!landscapePhone.matches || !drawer)
            return;
        if (document.body.classList.contains('playbox-landscape-menu-open')) {
            closeLandscapeMenu();
            return;
        }
        const nav = document.getElementById('playboxXboxMainNav');
        if (nav) {
            landscapeNavMarker = document.createComment('original Xbox navigation');
            nav.before(landscapeNavMarker);
            drawer.appendChild(nav);
        }
        const filter = document.querySelector('.section.active > .filter-panel');
        if (filter) {
            landscapeMovedFilter = filter;
            landscapeFilterMarker = document.createComment('original Xbox filters');
            filter.before(landscapeFilterMarker);
            drawer.appendChild(filter);
        }
        document.body.classList.add('playbox-landscape-menu-open');
        toggle.setAttribute('aria-expanded', 'true');
        updateLandscapeDrawerPosition();
    });
    backdrop?.addEventListener('click', closeLandscapeMenu);
    document.addEventListener('keydown', e => { if (e.key === 'Escape')
        closeLandscapeMenu(); });
    landscapePhone.addEventListener('change', () => { closeLandscapeMenu(); updateStickyOffsets(); });
    window.addEventListener('resize', () => {
        if (!landscapePhone.matches)
            closeLandscapeMenu();
        updateLandscapeDrawerPosition();
    }, { passive: true });
    window.addEventListener('scroll', updateLandscapeDrawerPosition, { passive: true });
    updateLandscapeDrawerPosition();
}
// Independent of data loading: the arrow must work even when Microsoft data fails.
window.topFunction = () => {
    closeLandscapeMenu();
    document.body.classList.remove('playbox-filters-collapsed');
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    window.scrollTo({ top: 0, left: 0, behavior });
};
function updateStickyOffsets() {
    const nav = document.querySelector('body > nav');
    const search = document.querySelector('.section.active > .search-box.green');
    // In landscape mode the nav is a floating popup, not a sticky header.
    const navHeight = landscapePhone.matches ? 0 : (nav?.getBoundingClientRect().height || 0);
    const searchHeight = search?.getBoundingClientRect().height || 0;
    document.documentElement.style.setProperty('--playbox-nav-height', Math.ceil(navHeight) + 'px');
    document.documentElement.style.setProperty('--playbox-search-height', Math.ceil(searchHeight) + 'px');
}
function setupScrolling() {
    const button = document.getElementById('scrollTopBtn');
    if (button)
        button.addEventListener('click', event => {
            event.preventDefault();
            window.topFunction();
        });
    const mobile = window.matchMedia('(max-width:700px)');
    let lastY = Math.max(0, window.scrollY), movement = 0;
    let scheduled = false;
    const update = () => {
        scheduled = false;
        const y = Math.max(0, window.scrollY);
        button?.classList.toggle('is-visible', y > 200);
        if (!mobile.matches) {
            document.body.classList.remove('playbox-filters-collapsed');
            movement = 0;
            lastY = y;
            return;
        }
        const delta = y - lastY;
        if (y < 90) {
            document.body.classList.remove('playbox-filters-collapsed');
            movement = 0;
        }
        else if (Math.abs(delta) > 0.5) {
            movement = Math.sign(movement) === Math.sign(delta) ? movement + delta : delta;
            if (y > 145 && movement > 22) {
                document.body.classList.add('playbox-filters-collapsed');
                movement = 0;
            }
            else if (movement < -14) {
                document.body.classList.remove('playbox-filters-collapsed');
                movement = 0;
            }
        }
        lastY = y;
    };
    window.addEventListener('scroll', () => {
        if (!scheduled) {
            scheduled = true;
            requestAnimationFrame(update);
        }
    }, { passive: true });
    window.addEventListener('resize', () => { updateStickyOffsets(); update(); }, { passive: true });
    mobile.addEventListener('change', () => { updateStickyOffsets(); update(); });
    if ('ResizeObserver' in window) {
        const nav = document.querySelector('body > nav');
        const observer = new ResizeObserver(() => updateStickyOffsets());
        if (nav)
            observer.observe(nav);
        document.querySelectorAll('.section > .search-box.green').forEach(el => observer.observe(el));
    }
    updateStickyOffsets();
    update();
}
window.searchGames = (input, id) => { if (configs[id])
    debounceRender(id); };
function parentFor(id) { return games.find(g => g.id === id); }
function openDialog(dialog) {
    if (typeof dialog.showModal === 'function') {
        if (!dialog.open)
            dialog.showModal();
    }
    else
        dialog.setAttribute('open', '');
}
function closeDialog(dialog) { if (typeof dialog.close === 'function' && dialog.open)
    dialog.close();
else
    dialog.removeAttribute('open'); }
async function openDescription(gameId, dlc) {
    const dlg = document.getElementById('playbox-xbox-description-dialog');
    if (!dlg)
        return;
    const content = document.getElementById('playbox-xbox-description-content');
    const subtitle = document.getElementById('playbox-xbox-description-subtitle');
    if (!content || !subtitle)
        return;
    content.textContent = 'Загружаю описание…';
    subtitle.textContent = dlc?.title || parentFor(gameId)?.title || '';
    subtitle.hidden = false;
    openDialog(dlg);
    try {
        const detail = await loadDetail(gameId);
        if (!dlg.open)
            return;
        const desc = dlc ? detail?.dlc.find(d => d.id === dlc.id)?.descriptionHtml : detail?.descriptionHtml;
        // Imported HTML is from the owner's trusted, preserved original site.
        content.innerHTML = desc || '<p>Описание пока отсутствует.</p>';
    }
    catch (err) {
        content.textContent = 'Описание не загрузилось. Проверьте соединение и повторите попытку.';
        console.error(err);
    }
}
let currentDlcGame = '';
const dlcDlg = document.createElement('dialog');
dlcDlg.className = 'xbox-dlc-dialog';
dlcDlg.id = 'playbox-dlc-lazy-dialog';
async function openDlc(gameId) {
    const g = parentFor(gameId);
    if (!g)
        return;
    currentDlcGame = gameId;
    dlcDlg.innerHTML = '<div class="xbox-dlc-head"><h2>' + esc(g.title) + ' — Дополнения</h2><button class="xbox-dlc-close" data-close-dlc type="button">×</button></div><div class="xbox-dlc-grid"><p>Загружаю дополнения…</p></div>';
    openDialog(dlcDlg);
    try {
        const details = await loadDetail(gameId);
        if (currentDlcGame !== gameId || !dlcDlg.open)
            return;
        const grid = dlcDlg.querySelector('.xbox-dlc-grid');
        if (!grid)
            return;
        grid.replaceChildren();
        if (!details?.dlc?.length) {
            grid.textContent = 'Дополнений пока нет';
            return;
        }
        const frag = document.createDocumentFragment();
        for (const d of details.dlc)
            frag.appendChild(dlcItem(d, g.title, g.productId));
        grid.appendChild(frag);
        refreshCart();
    }
    catch (err) {
        const grid = dlcDlg.querySelector('.xbox-dlc-grid');
        if (grid)
            grid.textContent = 'Не удалось загрузить дополнения. Попробуйте снова.';
        console.error(err);
    }
}
function setupDialogs() {
    document.body.appendChild(dlcDlg);
    document.addEventListener('click', event => {
        const el = event.target;
        const parentButton = el.closest('[data-game-dlc]');
        if (parentButton) {
            void openDlc(parentButton.dataset.gameDlc || '');
            return;
        }
        if (el.closest('[data-close-dlc]')) {
            closeDialog(dlcDlg);
            return;
        }
        const trigger = el.closest('.xbox-store-details-trigger');
        if (trigger) {
            const game = trigger.closest('[data-game-id]');
            const id = game?.dataset.gameId || currentDlcGame;
            if (!id)
                return;
            const title = trigger.closest('.xbox-dlc-item')?.querySelector('.xbox-dlc-title')?.textContent;
            if (title) {
                void loadDetail(id).then(det => openDescription(id, det?.dlc.find(d => d.title === title)));
            }
            else
                void openDescription(id);
        }
        if (el.closest('[data-xbox-description-close]')) {
            const dlg = document.getElementById('playbox-xbox-description-dialog');
            if (dlg)
                closeDialog(dlg);
        }
    });
    dlcDlg.addEventListener('click', e => { if (e.target === dlcDlg)
        closeDialog(dlcDlg); });
    document.getElementById('playbox-xbox-description-dialog')?.addEventListener('click', e => { if (e.target === e.currentTarget)
        closeDialog(e.currentTarget); });
}
function scheduleDlc(id) {
    const q = text(configs[id].search), v = ++indexVersion;
    let host = resultHosts.get(id);
    if (!host) {
        host = document.createElement('div');
        host.className = 'playbox-xbox-dlc-search-results';
        host.id = 'playboxXboxDlcSearchResults-' + id;
        gridOf(id)?.parentElement?.appendChild(host);
        resultHosts.set(id, host);
    }
    if (q.length < 2) {
        host.replaceChildren();
        return;
    }
    host.innerHTML = '<h2 class="playbox-xbox-dlc-search-results-head">🎮 Поиск DLC…</h2>';
    void loadDlcIndex().then(items => {
        if (v !== indexVersion || !resultHosts.get(id) || text(configs[id].search) !== q)
            return;
        const hits = items.filter(d => match(q, d.title, d.parentTitle)).slice(0, 100);
        const container = document.createElement('div');
        container.className = 'playbox-xbox-dlc-search-grid';
        const fragment = document.createDocumentFragment();
        for (const entry of hits) {
            fragment.appendChild(dlcItem({ ...entry, descriptionHtml: '' }, entry.parentTitle, entry.parentId));
        }
        container.appendChild(fragment);
        host.replaceChildren();
        if (hits.length) {
            const title = document.createElement('h2');
            title.className = 'playbox-xbox-dlc-search-results-head';
            title.textContent = '🎮 DLC / Дополнения — ' + hits.length + (hits.length === 100 ? ' (первые 100)' : '');
            host.append(title, container);
            refreshCart();
        }
    }).catch(e => { if (v === indexVersion)
        host.textContent = 'Ошибка поиска DLC'; console.error(e); });
}
async function boot() {
    setupLandscapeMenu();
    setupScrolling();
    setupFilters();
    setupDialogs();
    try {
        games = await loadGames();
        render('catalog');
        // Section nav stays identical to original Xbox design.
        document.querySelectorAll('.section').forEach(s => { s.style.display = s.id === 'catalog' ? 'block' : 'none'; s.classList.toggle('active', s.id === 'catalog'); });
        updateStickyOffsets();
    }
    catch (err) {
        console.error(err);
        gridOf('catalog').textContent = 'Не удалось загрузить каталог. Запустите сайт через HTTP/HTTPS, а не файл с диска.';
    }
}
void boot();
