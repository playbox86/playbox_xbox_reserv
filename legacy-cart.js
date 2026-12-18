
(function(){
  'use strict';
  var STORAGE='playbox_xbox_cart_v3';
  var WHATSAPP='79899320930';
  var TELEGRAM='nohchinohchiev';
  function load(){try{var data=JSON.parse(localStorage.getItem(STORAGE)||'[]');return Array.isArray(data)?data:[]}catch(e){return []}}
  function save(items){try{localStorage.setItem(STORAGE,JSON.stringify(items))}catch(e){console.warn('Корзина: невозможно сохранить',e)}renderCart()}
  function money(value){return Math.max(0,Math.round(Number(value)||0)).toLocaleString('ru-RU')+' ₽'}
  function norm(value){return String(value||'').replace(/\s+/g,' ').trim()}
  function escapeHtml(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]})}
  function getPriceFromText(value){var m=String(value||'').match(/(\d[\d\s]*)\s*₽/);return m?parseInt(m[1].replace(/\s/g,''),10):0}
  function getStorePriceFromRow(row){if(!row)return 0;var newPrice=row.querySelector('.new-price,.price-new');return getPriceFromText(newPrice?newPrice.textContent:row.textContent)}
  function itemId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
  // For existing customers whose saved cart predates the "market" property.
  function getCartRegion(item){
    if(!item||item.type==='sub'||item.purchaseType==='key')return 'OTHER';
    var market=String(item.market||'').toUpperCase();
    if(market==='US'||market==='TR')return market;
    var note=String(item.note||'');
    if(/🇹🇷|\bTR\b|Турци[яиюе]/i.test(note))return 'TR';
    if(/🇺🇸|\bUS\b|\bUSA\b|США/i.test(note))return 'US';
    return 'OTHER';
  }
  function regionTitle(region){return region==='US'?'🇺🇸 США':region==='TR'?'🇹🇷 Турция':'Другие товары'}
  function accountTitle(region){return region==='US'?'На любой аккаунт':region==='TR'?'Только на новый аккаунт':''}
  // Preserve the existing promotion: paid games and DLC count; subscriptions and keys do not.
  function isDiscountableItem(item){return !!item&&(item.type==='game'||item.type==='dlc')&&getCartRegion(item)!=='OTHER'&&(Number(item.price)||0)>0}
  function gamePlatform(item){
    if(item.platform)return String(item.platform);
    var title=String(item.title||'');
    if(/Original Xbox/i.test(title))return 'Original Xbox';
    if(/Xbox\s*360/i.test(title))return 'Xbox 360';
    if(/Xbox\s*One/i.test(title))return 'Xbox One';
    if(/Xbox\s*Series/i.test(title))return 'Xbox Series';
    return 'Xbox One / Series';
  }
  function itemTypeLabel(item){if(!item)return 'Товар';if(item.type==='game')return (item.preorder?'Предзаказ · ':'Игра · ')+gamePlatform(item);if(item.type==='dlc')return 'DLC / дополнение';if(item.type==='sub')return 'Подписка';return 'Товар'}
  function itemPriceText(item){return item&&item.type==='game'&&item.free===true&&(Number(item.price)||0)===0?'Бесплатно':money(item&&item.price)}
  function itemExtra(item){
    var note=norm(item.note||'');
    var chunks=note.split(/\s*·\s*/).filter(Boolean).filter(function(p){
      return !/^(?:🇺🇸\s*США|🇹🇷\s*Турция|США|Турция|На любой аккаунт|Только на новый аккаунт)$/i.test(p)
    });
    if(item.purchaseType==='key'&&chunks.indexOf('Ключ в наличии')<0)chunks.unshift('Ключ');
    if(item.year&&chunks.indexOf(String(item.year))<0)chunks.push(String(item.year));
    return chunks.join(' · ');
  }
  function duplicateKey(item){
    var market=getCartRegion(item);
    if(item.type==='dlc'&&item.productId)return 'dlc|'+String(item.productId).toUpperCase()+'|'+market;
    if(item.type==='game'&&item.productId)return 'game|'+String(item.productId).toUpperCase()+'|'+market;
    return [item.type,norm(item.title).toLowerCase(),market,item.purchaseType||''].join('|');
  }
  function ensureCartToast(){var t=document.getElementById('cartAddedToast');if(t)return t;t=document.createElement('div');t.id='cartAddedToast';t.className='cart-added-toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');document.body.appendChild(t);return t}
  function cartFeedback(message){var toast=ensureCartToast();toast.textContent='✓ '+message;toast.classList.remove('show');void toast.offsetWidth;toast.classList.add('show');clearTimeout(window.__playboxXboxCartToastTimer);window.__playboxXboxCartToastTimer=setTimeout(function(){toast.classList.remove('show')},1450);var floating=document.getElementById('cartFloat');if(floating){floating.classList.remove('cart-float-pulse');void floating.offsetWidth;floating.classList.add('cart-float-pulse');clearTimeout(window.__playboxXboxCartPulseTimer);window.__playboxXboxCartPulseTimer=setTimeout(function(){floating.classList.remove('cart-float-pulse')},800)}}
  function addItem(item){
    var items=load(),key=duplicateKey(item);
    if(items.some(function(existing){return duplicateKey(existing)===key})){renderCart();cartFeedback('Уже в корзине');return}
    item.cartKey=key;items.push(item);save(items);cartFeedback('Добавлено в корзину');
  }
  function openCart(){var overlay=document.getElementById('cartOverlay');if(overlay){overlay.classList.add('show');renderCart()}}
  function closeCart(){var overlay=document.getElementById('cartOverlay');if(overlay)overlay.classList.remove('show')}
  function cartTotals(items){
    var groups={US:{region:'US',items:[],subtotal:0,eligibleCount:0,eligibleSubtotal:0,discount:0,total:0},TR:{region:'TR',items:[],subtotal:0,eligibleCount:0,eligibleSubtotal:0,discount:0,total:0},OTHER:{region:'OTHER',items:[],subtotal:0,eligibleCount:0,eligibleSubtotal:0,discount:0,total:0}};
    var counts={game:0,dlc:0,sub:0};
    items.forEach(function(item,index){
      var g=groups[getCartRegion(item)],price=Math.max(0,Number(item.price)||0);
      g.items.push({item:item,index:index});g.subtotal+=price;
      if(counts[item.type]!==undefined)counts[item.type]++;
      if(isDiscountableItem(item)){g.eligibleCount++;g.eligibleSubtotal+=price}
    });
    var subtotal=0,discount=0,total=0;
    ['US','TR','OTHER'].forEach(function(region){var group=groups[region];group.discount=region==='OTHER'?0:Math.min(group.eligibleSubtotal,Math.max(0,group.eligibleCount-1)*500);group.total=group.subtotal-group.discount;subtotal+=group.subtotal;discount+=group.discount;total+=group.total});
    return {groups:groups,subtotal:subtotal,discount:discount,total:total,counts:counts};
  }
  function itemRows(items){return items.map(function(entry){
    var i=entry.item,detail=itemExtra(i);
    return '<div class="cart-item">'+
      '<div class="cart-item-main"><div class="cart-item-title">'+escapeHtml(i.title)+'</div><div class="cart-item-meta">'+escapeHtml(itemTypeLabel(i))+(detail?' · '+escapeHtml(detail):'')+'</div></div>'+
      '<div class="cart-item-price">'+escapeHtml(itemPriceText(i))+'</div>'+
      '<button type="button" class="cart-remove" data-remove="'+entry.index+'" aria-label="Удалить '+escapeHtml(i.title)+'">✕</button></div>'
  }).join('')}
  function regionHTML(group){if(!group.items.length)return '';
    var label=regionTitle(group.region),account=accountTitle(group.region),count=group.items.length;
    return '<section class="cart-region-section" data-cart-region="'+group.region+'">'+
      '<div class="cart-region-head"><div><div class="cart-region-name">'+label+'</div>'+(account?'<div class="cart-region-account">'+account+'</div>':'')+'</div><span class="cart-region-count">'+count+' '+(count===1?'позиция':count<5?'позиции':'позиций')+'</span></div>'+
      '<div class="cart-region-list">'+itemRows(group.items)+'</div>'+
      '<div class="cart-region-totals"><div><span>Сумма</span><strong>'+money(group.subtotal)+'</strong></div>'+
      (group.region!=='OTHER'?'<div><span>Скидка региона</span><strong class="cart-discount-value">'+(group.discount?'−'+money(group.discount):'0 ₽')+'</strong></div>':'')+
      '<div class="cart-region-final"><span>Итого '+(group.region==='OTHER'?'другие товары':group.region==='US'?'США':'Турция')+'</span><strong>'+money(group.total)+'</strong></div></div></section>'
  }
  function buildMessage(){
    var result=cartTotals(load()),lines=['Хочу оформить заказ на Xbox:',''];
    ['US','TR','OTHER'].forEach(function(region){var group=result.groups[region];if(!group.items.length)return;
      lines.push(regionTitle(region)+(accountTitle(region)?' — '+accountTitle(region):'')+':');
      group.items.forEach(function(entry,n){var i=entry.item;lines.push((n+1)+'. '+i.title+' — '+itemPriceText(i)+' ('+itemTypeLabel(i)+(itemExtra(i)?' · '+itemExtra(i):'')+')')});
      lines.push('Сумма '+regionTitle(region)+': '+money(group.subtotal));
      if(region!=='OTHER')lines.push('Скидка '+regionTitle(region)+': −'+money(group.discount));
      lines.push('Итого '+regionTitle(region)+': '+money(group.total));lines.push('');
    });
    lines.push('Игр: '+result.counts.game);
    if(result.counts.dlc)lines.push('DLC: '+result.counts.dlc);
    if(result.counts.sub)lines.push('Подписок: '+result.counts.sub);
    lines.push('Сумма без скидок: '+money(result.subtotal));
    lines.push('Общая скидка: −'+money(result.discount));
    lines.push('К ОПЛАТЕ: '+money(result.total));
    return lines.join('\n');
  }
  function renderCart(){
    var items=load(),box=document.getElementById('cartItems'),sum=document.getElementById('cartSummary'),floating=document.getElementById('cartFloat');
    if(floating){floating.classList.toggle('show',items.length>0);floating.innerHTML='<span class="cart-float-icon">🛒</span><span class="cart-float-label">Корзина</span><span class="cart-float-count">'+items.length+'</span>';floating.setAttribute('aria-label','Корзина: '+items.length+' товаров')}
    if(!box||!sum)return;
    if(!items.length){box.innerHTML='<div class="empty-cart">Корзина пустая. Добавь игру, DLC или подписку кнопкой на карточке.</div>';sum.innerHTML='';return}
    var result=cartTotals(items);
    box.innerHTML=['US','TR','OTHER'].map(function(region){return regionHTML(result.groups[region])}).join('');
    sum.innerHTML='<div class="cart-summary-heading">Итог заказа</div>'+
      '<div class="cart-summary-row"><span>Игры</span><strong>'+result.counts.game+'</strong></div>'+
      (result.counts.dlc?'<div class="cart-summary-row"><span>DLC / дополнения</span><strong>'+result.counts.dlc+'</strong></div>':'')+
      (result.counts.sub?'<div class="cart-summary-row"><span>Подписки</span><strong>'+result.counts.sub+'</strong></div>':'')+
      '<div class="cart-summary-row"><span>Без скидок</span><strong>'+money(result.subtotal)+'</strong></div>'+
      '<div class="cart-summary-row"><span>Скидка США + Турция</span><strong class="cart-discount-value">'+(result.discount?'−'+money(result.discount):'0 ₽')+'</strong></div>'+
      '<div class="cart-summary-total"><span>К оплате</span><strong>'+money(result.total)+'</strong></div>'+
      '<div class="cart-tip">Скидка считается отдельно: со второй платной игры или DLC одного региона −500 ₽, с третьей −1000 ₽ и так далее. Покупки США и Турции между собой не объединяются.</div>';
    box.querySelectorAll('[data-remove]').forEach(function(btn){btn.onclick=function(){var current=load();current.splice(Number(btn.dataset.remove),1);save(current)}});
  }
  function createButton(label,cssClass,onClick){var b=document.createElement('button');b.type='button';b.className='add-cart-btn '+(cssClass||'');b.textContent=label;b.onclick=onClick;return b}
  function setupGameButtons(){
    document.querySelectorAll('#catalog .card,#preorders .card,#xbox360 .card').forEach(function(card){
      if(card.querySelector('.cart-choice-wrap'))return;
      var body=card.querySelector('.card-body')||card,title=norm((card.querySelector('.title')||card).textContent),rows=Array.from(card.querySelectorAll('.price-row')).filter(function(row){return !row.closest('.xbox-dlc-block,dialog,[data-playbox-item-type="dlc"]')});
      var wrap=document.createElement('div');wrap.className='cart-choice-wrap';
      var year=norm((card.querySelector('.release-year-badge')||{}).textContent||card.getAttribute('data-year')||'');
      var platform=card.getAttribute('data-platform')||(/^.*\bXbox\s*360\b/i.test(title)?'Xbox 360':/Original\s+Xbox/i.test(title)?'Original Xbox':/Xbox\s+One/i.test(title)?'Xbox One':'Xbox Series');
      var preorder=!!card.closest('#preorders');
      var pid=card.getAttribute('data-xbox-product-id')||'';
      [['US','🇺🇸 США','На любой аккаунт'],['TR','🇹🇷 Турция','Только на новый аккаунт']].forEach(function(region){
        var market=region[0],label=region[1],account=region[2],row=rows.find(function(r){return r.getAttribute('data-xbox-market')===market});
        if(!row)return;
        if(market==='US'&&/Бесплатно/i.test(row.textContent)){
          wrap.appendChild(createButton('🛒 '+label+' — Бесплатно','store',function(){addItem({id:itemId(),type:'game',productId:pid,title:title,market:market,platform:platform,preorder:preorder,year:year,price:0,free:true,note:label+' · '+account})}));return
        }
        var price=getStorePriceFromRow(row);
        if(price>0)wrap.appendChild(createButton('🛒 '+label+' — '+money(price),'store',function(){addItem({id:itemId(),type:'game',productId:pid,title:title,market:market,platform:platform,preorder:preorder,year:year,price:price,note:label+' · '+account})}));
      });
      var keyRow=rows.find(function(row){return /КЛЮЧ/i.test(row.textContent)&&getPriceFromText(row.textContent)>0});
      if(keyRow){var keyPrice=getPriceFromText(keyRow.textContent);if(keyPrice>0)wrap.appendChild(createButton('🛒 Ключ — '+money(keyPrice),'key',function(){addItem({id:itemId(),type:'game',title:title,platform:platform,price:keyPrice,purchaseType:'key',year:year,note:'Ключ в наличии'})}))}
      if(!wrap.children.length)return;
      var dlcBlock=body.querySelector('.xbox-dlc-block');if(dlcBlock)body.insertBefore(wrap,dlcBlock);else body.appendChild(wrap);
    });
  }
  function setupDlcButtons(){
    document.querySelectorAll('.xbox-dlc-add-cart-btn').forEach(function(btn){
      if(btn.dataset.cartBound==='1')return;btn.dataset.cartBound='1';
      btn.onclick=function(){
        var price=Number(btn.getAttribute('data-xbox-dlc-price'))||0;if(price<=0)return;
        var title=btn.getAttribute('data-xbox-dlc-title')||'DLC',parent=btn.getAttribute('data-xbox-dlc-parent')||'',pid=btn.getAttribute('data-xbox-dlc-id')||'',market=btn.getAttribute('data-xbox-dlc-market')||'US';
        var label=regionTitle(market),account=accountTitle(market),dialog=btn.closest&&btn.closest('dialog');
        if(dialog){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open')}
        addItem({id:pid||itemId(),productId:pid,type:'dlc',title:title,market:market,price:price,note:label+' · '+account+(parent?' · DLC для '+parent:'')});
      };
    });
  }
  // A promotion is valid through the end of its displayed date. Expired
  // subscriptions revert to the old retail price without a site rescan.
  function updateSubscriptionPrice(row){
    var current=Number(row.getAttribute('data-current-price'))||0;
    var normal=Number(row.getAttribute('data-regular-price'))||current;
    var end=row.getAttribute('data-sale-end')||'';
    var parts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(end);
    if(parts){
      var expiry=new Date(Number(parts[1]),Number(parts[2])-1,Number(parts[3]),23,59,59,999);
      if(!isNaN(expiry.getTime())&&Date.now()>expiry.getTime()){
        current=normal;
        row.setAttribute('data-current-price',String(current));
        row.removeAttribute('data-sale-end');
        var old=row.querySelector('.gamepass-old-price');if(old)old.remove();
        var until=row.querySelector('.gamepass-sale-end');if(until)until.remove();
        var strong=row.querySelector('.gamepass-current-price');if(strong)strong.textContent=money(current);
      }
    }
    return current;
  }
  function setupSubButtons(){
    document.querySelectorAll('#subs .price,#subs .gamepass-item').forEach(function(row){
      if(row.classList.contains('gamepass-item'))updateSubscriptionPrice(row);
      if(row.querySelector('.add-cart-btn'))return;
      row.appendChild(createButton('🛒 Добавить подписку','subscription',function(){
        var name=row.getAttribute('data-subscription-name')||'';
        var term=row.getAttribute('data-subscription-term')||'';
        var section=row.closest('.content,.section-sub')||document.getElementById('subs');
        var note=name?'Подписки Xbox':(section&&section.id?section.id.toUpperCase():'Подписка');
        var title=name&&term?name+' — '+term:norm(row.textContent.replace(/Добавить подписку/g,''));
        var price=row.hasAttribute('data-current-price')?updateSubscriptionPrice(row):getStorePriceFromRow(row);
        if(price<=0){alert('Цена подписки сейчас недоступна.');return;}
        addItem({id:itemId(),type:'sub',title:title,price:price,note:note});
      }));
    });
  }
  function setupCartPanel(){
    if(document.getElementById('cartOverlay'))return;
    var overlay=document.createElement('div');overlay.id='cartOverlay';overlay.className='cart-overlay';overlay.innerHTML='<div class="cart-panel" role="dialog" aria-modal="true" aria-label="Корзина"><div class="cart-head"><h2>🛒 Корзина</h2><button type="button" class="cart-close" id="cartClose" aria-label="Закрыть корзину">✕</button></div><div id="cartItems" class="cart-items"></div><div id="cartSummary" class="cart-summary"></div><div class="cart-actions"><button class="cart-btn copy" id="cartCopy">📋 Копировать заказ</button><button class="cart-btn whatsapp" id="cartWhatsapp">Оформить через WhatsApp</button><button class="cart-btn telegram" id="cartTelegram">Оформить через Telegram</button><button class="cart-btn vk" id="cartVk">Оформить через ВКонтакте</button><button class="cart-btn max" id="cartMaxBtn">Оформить через MAX</button><button class="cart-btn clear" id="cartClear">Очистить</button></div></div>';
    document.body.appendChild(overlay);overlay.addEventListener('click',function(e){if(e.target===overlay)closeCart()});document.getElementById('cartClose').onclick=closeCart;
    document.addEventListener('keydown',function(event){if(event.key==='Escape'&&overlay.classList.contains('show'))closeCart()});
  }
  function copyOrderText(){var content=buildMessage();if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(content);
    return new Promise(function(resolve,reject){try{var ta=document.createElement('textarea');ta.value=content;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;left:-9999px;top:0';document.body.appendChild(ta);ta.focus();ta.select();var done=document.execCommand('copy');ta.remove();done?resolve():reject(new Error('copy failed'))}catch(e){reject(e)}})
  }
  function setupActions(){
    var cp=document.getElementById('cartCopy'),w=document.getElementById('cartWhatsapp'),t=document.getElementById('cartTelegram'),v=document.getElementById('cartVk'),c=document.getElementById('cartClear');
    if(cp)cp.onclick=function(){copyOrderText().then(function(){var old=cp.textContent;cp.textContent='✅ Заказ скопирован';setTimeout(function(){cp.textContent=old},1800)}).catch(function(){alert('Не удалось скопировать автоматически. Попробуйте ещё раз.')})};
    if(w)w.onclick=function(){window.open('https://wa.me/'+WHATSAPP+'?text='+encodeURIComponent(buildMessage()),'_blank')};
    if(t)t.onclick=function(){window.open('https://t.me/'+TELEGRAM+'?text='+encodeURIComponent(buildMessage()),'_blank')};
    if(v)v.onclick=function(){copyOrderText().then(function(){alert('Заказ скопирован. Откройте ВКонтакте и вставьте текст в чат продавцу.')}).catch(function(){alert('Не удалось скопировать заказ автоматически.')})};
    if(c)c.onclick=function(){if(confirm('Очистить корзину?'))save([])};
  }
  document.addEventListener('DOMContentLoaded',function(){setupCartPanel();var f=document.createElement('button');f.type='button';f.id='cartFloat';f.className='cart-float';f.onclick=openCart;document.body.appendChild(f);setupGameButtons();setupSubButtons();setupDlcButtons();setupActions();renderCart()});
  window.PlayboxXboxRefreshButtons=function(){setupGameButtons();setupDlcButtons();};
  window.playboxCartRender=renderCart;
  window.playboxCartBuildMessage=buildMessage;
  // Readonly helper for diagnostics, independent of presentation.
  window.playboxCartGetTotals=function(){return cartTotals(load())};
})();

