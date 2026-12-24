export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
export const money = (n) => Math.round(n).toLocaleString('ru-RU') + ' ₽';
export function priceView(p, market, dlc = false) {
    const label = market === 'us' ? '🇺🇸 США' : '🇹🇷 Турция';
    const extra = p.language && p.language !== 'unknown' && !dlc ? ' — ' + esc(p.language) : '';
    const account = p.note || (market === 'us' ? 'На любой аккаунт' : 'Только на новый аккаунт');
    const note = ' — <span class="xbox-account-note">' + esc(account) + '</span>';
    const price = (p.available && typeof p.current === 'number' && p.current > 0)
        ? (p.old !== null && p.old > p.current ? `<span class="old-price">${money(p.old)}</span> <span class="new-price">${money(p.current)}</span>` : `<span class="xbox-price-regular">${money(p.current)}</span>`)
        : (p.free ? '<span class="xbox-price-regular">Бесплатно</span>' : '<span class="xbox-region-unavailable">Недоступно в регионе</span>');
    return `<div class="${dlc ? 'xbox-dlc-price-row' : 'price-row'}" data-xbox-market="${market.toUpperCase()}"${!p.available && !p.free ? ' data-xbox-unavailable="true"' : ''}>${label} — ${price}${extra}${p.available || p.free ? note : ''}</div>`;
}
export function gameCard(g) {
    const el = document.createElement('div');
    el.className = 'card' + (g.sourceSection === 'xbox360' ? ' xbox-legacy-card' : '');
    el.setAttribute('data-game-id', g.id);
    el.setAttribute('data-title', g.title);
    el.setAttribute('data-genre', g.genreKey || '');
    el.setAttribute('data-genre-label', g.genre);
    el.setAttribute('data-year', String(g.year || ''));
    el.setAttribute('data-search', (g.aliases || []).join(' | '));
    el.setAttribute('data-platform', g.platform);
    el.setAttribute('data-xbox-product-id', g.productId || '');
    const year = g.year ? `<div class="release-year-badge">📅 Год выпуска: ${g.year}</div>` : '<div class="release-year-badge unknown">📅 Год выпуска: уточняется</div>';
    const genre = g.genre ? `<div class="genre-badge">🎭 Жанр: ${esc(g.genre)}</div>` : '';
    const date = g.releaseNote ? `<div class="discount">${esc(g.releaseNote)}</div>` : '';
    const sale = Object.entries(g.prices).filter(([, p]) => p.discounted && p.discountEndDate).map(([m, p]) => `<div class="playbox-sale-end">🏷️ ${m === 'us' ? '🇺🇸' : '🇹🇷'} Скидка до ${esc(p.discountEndDate)}</div>`).join('');
    const video = g.video ? `<div class="subscription-link"><a href="${esc(g.video)}" target="_blank" rel="noopener" style="color:#00aaff;font-weight:bold;text-decoration:none">ВИДЕО</a></div>` : '';
    const descrip = `<div class="xbox-store-details"><button class="xbox-store-details-trigger" aria-haspopup="dialog" data-game-description="${esc(g.id)}" type="button">📖 Описание и состав издания</button></div>`;
    const dlc = g.dlcCount ? `<div class="xbox-dlc-block"><button class="xbox-dlc-modal-btn" type="button" data-game-dlc="${esc(g.id)}">🎮 DLC / Дополнения · ${g.dlcCount}</button></div>` : '';
    el.innerHTML = `<img class="cover" src="${esc(g.cover)}" alt="${esc(g.title)}" loading="lazy" decoding="async"/><div class="card-body"><div class="title">${esc(g.title)}</div>${year}${genre}<div class="prices">${priceView(g.prices.us, 'us')}${priceView(g.prices.tr, 'tr')}${sale}${video}</div>${date}${descrip}${dlc}</div>`;
    return el;
}
export function dlcItem(d, parentTitle, parentId) {
    const el = document.createElement('div');
    el.className = 'xbox-dlc-item';
    el.setAttribute('data-playbox-item-type', 'dlc');
    el.setAttribute('data-xbox-product-id', d.productId);
    el.setAttribute('data-xbox-parent-product-id', parentId);
    const cover = d.cover ? `<img class="xbox-dlc-cover" src="${esc(d.cover)}" loading="lazy" decoding="async" alt="${esc(d.title)}">` : '<div class="xbox-dlc-cover-placeholder">🎮</div>';
    const rows = ['us', 'tr'].map(m => {
        const p = d.prices[m];
        return priceView(p, m, true) + (p.available && p.current !== null && p.current > 0 ? `<button type="button" class="add-cart-btn dlc xbox-dlc-add-cart-btn" data-xbox-dlc-id="${esc(d.productId)}" data-xbox-dlc-title="${esc(d.title)}" data-xbox-dlc-market="${m.toUpperCase()}" data-xbox-dlc-price="${p.current}" data-xbox-dlc-parent="${esc(parentTitle)}">🛒 ${m === 'us' ? '🇺🇸 США' : '🇹🇷 Турция'} — ${money(p.current)}</button>` : '');
    }).join('');
    el.innerHTML = cover + `<div class="xbox-dlc-body"><div class="xbox-dlc-title">${esc(d.title)}</div>${rows}` + (d.descriptionHtml ? `<div class="xbox-store-details"><button type="button" class="xbox-store-details-trigger" data-dlc-description="1">📖 Описание и состав издания</button><div class="xbox-store-details-body" hidden>${d.descriptionHtml}</div></div>` : '') + '</div>';
    return el;
}
