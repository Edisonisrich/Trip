(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const lang = new URLSearchParams(location.search).get('lang') === 'ko' ? 'ko' : 'zh-Hant';
  const ko = lang === 'ko';
  const translations = window.SAKURA_KO || {data:{},ui:{}};
  const ui = translations.ui || {};
  const t = s => ko && Object.prototype.hasOwnProperty.call(ui,s) ? ui[s] : s;
  const uiKeys = Object.keys(ui).sort((a,b)=>b.length-a.length);
  const translateUI = s => {
    if(!ko || !s) return s;
    let result = '';
    for(let i=0;i<s.length;){
      const match=uiKeys.find(k=>s.startsWith(k,i));
      if(match){result+=ui[match];i+=match.length;}
      else {result+=s[i];i++;}
    }
    return result;
  };
  const translateData = (v,key='') => {
    if (!ko || ['address','destination','url','source'].includes(key)) return v;
    if (typeof v === 'string') return Object.prototype.hasOwnProperty.call(translations.data,v) ? translations.data[v] : (key==='type'?t(v):v);
    if (Array.isArray(v)) return v.map(x=>translateData(x,key));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,translateData(x,k)]));
    return v;
  };
  document.documentElement.lang = lang;
  const withLang = (href,target=lang) => {
    const u = new URL(href, location.href);
    if(target === 'ko') u.searchParams.set('lang','ko');
    else u.searchParams.delete('lang');
    return u.pathname+u.search+u.hash;
  };
  document.querySelectorAll('[data-lang]').forEach(a=>{
    a.href=withLang(location.href,a.dataset.lang);
    if(a.dataset.lang===lang) a.setAttribute('aria-current','true');
    else a.removeAttribute('aria-current');
  });
  const localizeText = root => {
    if(!ko || !root) return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let n;
    while((n=walker.nextNode())){
      if(!n.parentElement || n.parentElement.closest('script,style,[data-lang],.dest > b,.dest > span,.hero-credit')) continue;
      n.nodeValue=translateUI(n.nodeValue);
    }
  };
  const preserveLanguage = () => {
    if(!ko) return;
    document.querySelectorAll('#summary a,#daynav a,#days a,#bottom a').forEach(a=>{
      const href=a.getAttribute('href');
      if(href && (href==='./' || href.startsWith('?'))) a.href=withLang(href);
    });
  };
  localizeText(document.body);

  const esc = (v='') => String(v).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const maps = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  const money = n => 'NT' + String.fromCharCode(36) + Math.round(Number(n)||0).toLocaleString('zh-TW');

  function eventRow(item){
    const chips = (item.chips || []).map(c => '<span class="chip">'+esc(c)+'</span>').join('');
    return '<div class="row"><div class="time">'+esc(item.time||'')+'</div><div class="rail"><div class="dot"></div></div><div class="card"><div class="cardbody"><div class="title">'+esc(item.title)+'</div>'+(item.desc?'<div class="desc">'+esc(item.desc)+'</div>':'')+(chips?'<div class="chips">'+chips+'</div>':'')+'</div></div></div>';
  }

  function moveRow(item){
    const copyText = [item.destination, item.address].filter(Boolean).join('\n');
    return '<div class="row move"><div class="time">'+esc(item.time||'')+'</div><div class="rail"><div class="dot"></div></div><div class="card"><div class="cardbody"><div class="route"><div class="title">'+esc(item.from)+' → '+esc(item.to)+'</div><span class="mode">'+esc(item.mode||'MOVE')+'</span></div>'+(item.desc?'<div class="desc">'+esc(item.desc)+'</div>':'')+(item.destination?'<div class="dest" data-copy="'+esc(copyText)+'"><b>'+esc(item.destination)+'</b>'+(item.address?'<span>'+esc(item.address)+'</span>':'')+'<div class="actions"><button class="btn copy">複製目的地</button><a class="btn secondary" target="_blank" rel="noopener" href="'+maps(copyText)+'">開地圖</a></div></div>':'')+'</div></div></div>';
  }

  function alertBox(a){
    return '<div class="alert"><b>'+esc(a.title)+'</b><span>'+esc(a.text)+'</span></div>';
  }

  function detailRows(details){
    return (details||[]).map(d=>'<div class="detailrow"><span>'+esc(d.label)+'</span><b>'+esc(d.value)+'</b></div>').join('');
  }

  function bookingDetails(x, dark=false){
    const rows = detailRows(x.details);
    const note = x.note ? '<div class="detailnote">'+esc(x.note)+'</div>' : '';
    const cls = dark ? ' bookingdetail dark' : ' bookingdetail';
    return (rows||note) ? '<div class="'+cls.trim()+'">'+rows+note+'</div>' : '';
  }

  function renderBudget(budget){
    if(!budget || !(budget.items||[]).some(x=>x.status!=='pending' && x.status!=='excluded' && (x.twd!=null || x.foreign))) return '<section class="budgetpage"><div class="budgetnotes">費用待提供，尚未建立支出紀錄。</div></section>';
    const all=(budget.items||[]).filter(x=>x.status!=='pending' && x.status!=='excluded' && (x.twd!=null || x.foreign));
    const twdEntries=all.filter(x=>x.twd!=null && Number.isFinite(Number(x.twd)) && x.includeInTotal!==false);
    const total=twdEntries.reduce((s,x)=>s+Number(x.twd),0);
    const people=Number(budget.people)||1;
    const groups=[
      ['food','餐飲'],
      ['shopping','購物'],
      ['souvenir','伴手禮'],
      ['lodging','住宿'],
      ['transport','交通'],
      ['entertainment','娛樂'],
      ['other','其他']
    ];
    const itemRow=x=>{
      const foreign=x.foreign?'<span class="foreign">'+esc(x.foreign)+'</span>':'';
      const twd=(x.twd!=null && Number.isFinite(Number(x.twd)))?'<strong>'+money(x.twd)+'</strong>':'';
      const unconverted=(x.foreign && x.twd==null)?'<span class="notcounted">原幣記帳</span>':'';
      return '<div class="budgetrow"><div><b>'+esc(x.label)+'</b>'+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</div><div class="budgetprice">'+foreign+twd+unconverted+'</div></div>';
    };
    const rows=groups.map(([key,label])=>{
      const items=all.filter(x=>(x.category||'other')===key);
      const subtotal=items.filter(x=>x.twd!=null && Number.isFinite(Number(x.twd)) && x.includeInTotal!==false).reduce((s,x)=>s+Number(x.twd),0);
      const yen=items.filter(x=>typeof x.foreign==='string' && /¥/.test(x.foreign)).reduce((s,x)=>s+(Number(String(x.foreign).replace(/[^0-9.-]/g,''))||0),0);
      const pending=(budget.items||[]).some(x=>(x.category||'other')===key && x.status==='pending');
      const parts=[];
      if(subtotal) parts.push(money(subtotal));
      if(yen) parts.push('¥'+yen.toLocaleString('en-US'));
      if(!parts.length) parts.push('—');
      return '<div class="budgetgroup" id="cost-'+key+'"><h3>'+esc(label)+' · '+parts.join(' + ')+(pending?' + 待補':'')+'</h3>'+items.map(itemRow).join('')+'</div>';
    }).join('');
    return '<section class="budgetpage"><div class="budgethero"><small>已換算台幣旅費合計</small><strong>'+money(total)+'</strong><div>'+people+' 人平均約 '+money(total/people)+' · 日圓原幣支出另列</div></div>'+rows+(budget.fxNote?'<div class="fxnote">'+esc(budget.fxNote)+'</div>':'')+'</section>';
  }
  function renderOverview(data){
    const slotLabel = t => {
      const s=String(t||'');
      if (/出發前|通關後|白天|上午|09:30|11:00/.test(s)) return '上午';
      if (/15:00|16:00|下午/.test(s)) return '下午';
      if (/19:00|20:10|住宿|晚上|當日/.test(s)) return '晚上';
      return '行程';
    };
    const dayCols=(data.days||[]).map((d,i)=>{
      const items=(d.items||[]).map(x=>{
        const title=x.type==='move' ? (esc(x.from)+' → '+esc(x.to)) : esc(x.title||'');
        return '<div class="overview-event"><span>'+esc(x.time||slotLabel(x.time))+'</span><b>'+title+'</b>'+(x.mode?'<em>'+esc(x.mode)+'</em>':'')+'</div>';
      }).join('');
      return '<a class="overview-day" href="?day='+(i+1)+'"><div class="overview-dayhead"><small>DAY '+String(i+1).padStart(2,'0')+' · '+esc(d.dow)+'</small><strong>'+esc(d.date)+'</strong><h3>'+esc(d.short||d.title)+'</h3></div><div class="overview-events">'+items+'</div><div class="overview-open">查看完整行程 →</div></a>';
    }).join('');
    return '<section class="trip-overview"><div class="overview-heading"><div><div class="kicker">TRIP AT A GLANCE</div><h2>五日行程總覽</h2></div><p>先看五天全程，再用上方日期 Tab 進入每天的詳細時間軸。</p></div><div class="overview-grid">'+dayCols+'</div></section>';
  }

  function renderCostSummary(budget){
    const all=(budget?.items||[]).filter(x=>x.status!=='pending' && x.status!=='excluded' && (x.twd!=null || x.foreign));
    const groups=[
      ['food','餐飲','餐點、飲料','🍜'],
      ['shopping','購物','超市、一般採買','🛍️'],
      ['souvenir','伴手禮','禮品、紀念品','🎁'],
      ['lodging','住宿','飯店、住宿','🏨'],
      ['transport','交通','機票、接送、計程車','🚗'],
      ['entertainment','娛樂','景點、門票','🎟️']
    ];
    const twdSubtotal=key=>all.filter(x=>x.category===key && x.twd!=null && Number.isFinite(Number(x.twd)) && x.includeInTotal!==false).reduce((sum,x)=>sum+Number(x.twd),0);
    const yenSubtotal=key=>all.filter(x=>x.category===key && x.includeInTotal!==false && typeof x.foreign==='string' && /¥/.test(x.foreign)).reduce((sum,x)=>sum+(Number(String(x.foreign).replace(/[^0-9.-]/g,''))||0),0);
    const total=all.filter(x=>x.twd!=null && Number.isFinite(Number(x.twd)) && x.includeInTotal!==false).reduce((sum,x)=>sum+Number(x.twd),0);
    const cards=groups.map(([key,label,desc,icon])=>{
      const twd=twdSubtotal(key), yen=yenSubtotal(key);
      const pending=(budget?.items||[]).some(x=>x.category===key && x.status==='pending' && x.includeInTotal!==false);
      const amounts=[];
      if(twd) amounts.push(money(twd));
      if(yen) amounts.push('¥'+yen.toLocaleString('en-US'));
      if(!amounts.length) amounts.push('—');
      return '<a class="box cost-summary-card" href="?view=cost#cost-'+key+'"><span class="cost-summary-icon" aria-hidden="true">'+icon+'</span><small>'+label+'</small><strong>'+amounts.join(' + ')+(pending?' + 待補':'')+'</strong><span class="cost-summary-desc">'+desc+'</span></a>';
    }).join('');
    const otherTwd=twdSubtotal('other');
    const otherYen=yenSubtotal('other');
    const otherParts=[];
    if(otherTwd) otherParts.push(money(otherTwd));
    if(otherYen) otherParts.push('¥'+otherYen.toLocaleString('en-US'));
    const other=otherParts.length?'<a href="?view=cost#cost-other">其他 '+otherParts.join(' + ')+'</a>':'';
    return cards+'<div class="cost-summary-footer"><a href="?view=cost">已換算台幣合計 <b>'+(all.length?money(total):'待提供')+'</b></a>'+other+'</div>';
  }
  function render(rawData){
    const data = translateData(rawData);
    document.title = data.title + '｜Trip';
    $('#trip-title').textContent = data.title;
    const metaLine = [data.dateLabel, data.durationLabel, data.partyLabel].filter(Boolean).join('｜');
    $('#trip-subtitle').textContent = metaLine || data.subtitle || '';
    $('#trip-eyebrow').textContent = data.eyebrow || 'TRIP';

    const hero = document.querySelector('.hero');
    if (data.coverImage && data.coverImage.url) {
      hero.classList.add('has-photo');
      hero.style.setProperty('--hero-image', 'url("' + data.coverImage.url.replace(/"/g, '%22') + '")');
      let credit = document.getElementById('hero-credit');
      if (!credit) {
        credit = document.createElement('a');
        credit.id = 'hero-credit';
        credit.className = 'photo-credit hero-credit';
        credit.target = '_blank';
        credit.rel = 'noopener';
        document.querySelector('.hero .shell').appendChild(credit);
      }
      credit.href = data.coverImage.source || '#';
      credit.textContent = data.coverImage.credit || 'Photo';
    }

    $('#summary').innerHTML = renderCostSummary(data.budget);

    const params = new URLSearchParams(location.search);
    const view = params.get('view');
    const hasDay = params.has('day');
    const requestedDay = Math.max(1, Math.min((data.days||[]).length, parseInt(params.get('day') || '1', 10) || 1));
    const isOverview = !view && !hasDay;

    $('#daynav').innerHTML =
      '<a class="daypill '+(isOverview?'active':'')+'" href="./"><div class="dow">ALL</div><div class="date">總覽</div></a>' +
      (data.days||[]).map((d,i)=>'<a class="daypill '+(!view && !isOverview && requestedDay===i+1?'active':'')+'" href="?day='+(i+1)+'"><div class="dow">'+esc(d.dow)+'</div><div class="date">'+esc(d.date)+'</div></a>').join('') +
      '<a class="daypill '+(view==='cost'?'active':'')+'" href="?view=cost"><div class="dow">$</div><div class="date">費用</div></a>' +
      '<a class="daypill '+(view==='info'?'active':'')+'" href="?view=info"><div class="dow">INFO</div><div class="date">Tickets</div></a>';

    if (isOverview) {
      $('#days').innerHTML = renderOverview(data);
    } else if (!view) {
      const i = requestedDay - 1;
      const d = (data.days||[])[i];
      if (d) {
        const rows=(d.items||[]).map(x=>x.type==='move'?moveRow(x):eventRow(x)).join('');
        const alerts=(d.alerts||[]).map(alertBox).join('');
        const dayPhoto = d.image && d.image.url ? '<figure class="dayphoto"><img src="'+esc(d.image.url)+'" alt="'+esc(d.image.alt||d.title)+'" loading="eager"><figcaption><a target="_blank" rel="noopener" href="'+esc(d.image.source||'#')+'">'+esc(d.image.credit||'Photo')+'</a></figcaption></figure>' : '';
        $('#days').innerHTML = '<section class="day single-day" id="day-'+requestedDay+'"><div class="dayhead"><div><div class="kicker">'+esc(d.dow)+' · '+esc(d.date)+'</div><h2>'+esc(d.title)+'</h2></div><div class="daynum">'+String(requestedDay).padStart(2,'0')+'</div></div>'+(d.intro?'<p class="intro">'+esc(d.intro)+'</p>':'')+dayPhoto+'<div class="timeline">'+rows+'</div>'+alerts+'</section>';
      } else {
        $('#days').innerHTML = '';
      }
    } else {
      $('#days').innerHTML = '';
    }

    const budgetEl = $('#budget');
    if (budgetEl) {
      if (view === 'cost') {
        budgetEl.style.display = 'block';
        budgetEl.innerHTML = renderBudget(data.budget);
        if (/^#cost-[a-z]+$/.test(location.hash)) requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start'}));
      } else {
        budgetEl.style.display = 'none';
        budgetEl.innerHTML = '';
      }
    }

    if (view === 'info') {
      $('#wallet').style.display = 'block';
      $('#wallet').innerHTML = '<h2>Tickets & Bookings</h2><div class="walletgrid">'+(data.wallet||[]).map(w=>{
        const hasMore = (w.details&&w.details.length) || w.note;
        if(!hasMore) return '<div class="ticket"><small>'+esc(w.type)+'</small><b>'+esc(w.title)+'</b><div class="meta">'+esc(w.meta)+'</div></div>';
        return '<details class="ticket ticket-expand"><summary><div><small>'+esc(w.type)+'</small><b>'+esc(w.title)+'</b><div class="meta">'+esc(w.meta)+'</div><span class="tapmore darktext">點開看完整資訊</span></div><span class="chevron light">⌄</span></summary>'+bookingDetails(w,true)+'</details>';
      }).join('')+'</div>';
    } else {
      $('#wallet').style.display = 'none';
      $('#wallet').innerHTML = '';
    }

    $('#bottom').innerHTML =
      '<a class="nav '+(isOverview?'active':'')+'" href="./"><b>▦</b>總覽</a>' +
      (data.days||[]).map((d,i)=>'<a class="nav '+(!view && !isOverview && requestedDay===i+1?'active':'')+'" href="?day='+(i+1)+'"><b>'+String(i+1).padStart(2,'0')+'</b>'+esc(d.short||d.dow)+'</a>').join('') +
      '<a class="nav '+(view==='cost'?'active':'')+'" href="?view=cost"><b>$</b>費用</a>' +
      '<a class="nav '+(view==='info'?'active':'')+'" href="?view=info"><b>◎</b>資訊</a>';

    localizeText(document.body);
    preserveLanguage();
    const loading = $('#loading');
    if (loading) loading.remove();

    document.querySelectorAll('.copy').forEach(btn=>btn.addEventListener('click',async()=>{
      const box=btn.closest('[data-copy]');
      const value=box?box.getAttribute('data-copy'):'';
      try{
        await navigator.clipboard.writeText(value);
        const old=btn.textContent;
        btn.textContent=t('已複製 ✓');
        setTimeout(()=>btn.textContent=old,1200);
      } catch(e) {
        window.prompt(t('請複製：'),value);
      }
    }));
  }

  fetch('./trip.json?v=20270331-hero-v4',{cache:'no-store'})
    .then(r=>{if(!r.ok) throw new Error('HTTP '+r.status); return r.json();})
    .then(render)
    .catch(err=>{
      const loading = $('#loading');
      if (loading) {
        loading.className='error';
        loading.textContent=t('行程資料載入失敗，請重新整理頁面。')+' '+err.message;
      }
    });
})();