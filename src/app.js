import {track} from './analytics.js';import {dateKey,formatDate,draw,daily} from './modules/tarot.js';import {load,save,pruneHistory} from './storage.js';import {init,user,telegram} from './integrations/telegram.js';import {tabs,icons,cardOutline} from './navigation.js';
const launchTab=new URLSearchParams(location.search).get('screen')==='spreads'?'spreads':'daily';
const app=document.querySelector('#app'),nav=document.querySelector('#nav');const get=async p=>{const r=await fetch(p);if(!r.ok)throw Error(p);return r.json()};const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let store;try{store=localStorage}catch{}const key='lvt.v1.'+(user?.id??'guest');const state=load(store,key);state.lang??=(user?.language_code??navigator.language).startsWith('ru')?'ru':'en';let locales,deck,cards,meanings,positionTexts,spreads,tab=window.location.hash==='#settings'?'settings':launchTab,views={spreads:null,history:null,settings:null},storageOK=true,lastDay;
const t=k=>locales[state.lang][k]??k, l=x=>x?.[state.lang]??'', card=id=>cards.find(c=>c.id===id), today=()=>dateKey(new Date(),state.zone), date=k=>formatDate(k,state.lang), persist=()=>{pruneHistory(state,today());storageOK=save(store,key,state)}, txt=x=>esc(x||t('missing')), title=x=>`<h1>${esc(x)}</h1>`, btn=(label,action,value='',cls='')=>`<button class="${cls}" data-action="${action}" data-value="${esc(value)}">${esc(label)}</button>`, panel=(heading,body)=>`<section class="panel"><h2>${esc(heading)}</h2>${body}</section>`;
function image(c,zoom=false,reveal=null){
  const path=c?c.image:deck.back;
  const art=`<img src="${esc(path||deck.placeholder)}" alt="${esc(reveal?'':path?(c?l(c.name):t('open')):t('placeholder'))}"${reveal?' width="768" height="1326"':''}>`;
  let content=art;
  if(reveal){
    content=`<button type="button" class="spread-reveal-target" data-action="reveal" data-value="${reveal.index}" aria-label="${esc(t('open')+' — '+reveal.position)}">${art}</button>`;
  }else if(zoom&&c){
    content=`<button type="button" class="card-zoom" data-action="card-zoom" data-value="${esc(c.id)}" aria-label="${esc(t('enlargeCard').replace('{name}',()=>l(c.name)))}">${art}</button>`;
  }
  return `<figure class="card-art">${content}${path?'':`<figcaption>${esc(t('placeholder'))}</figcaption>`}</figure>`;
}
function showCardZoom(id){
  const drawnCard=card(id);
  if(!drawnCard)return;
  const dialog=document.createElement('dialog');
  dialog.className='card-zoom-dialog';
  dialog.setAttribute('aria-label',l(drawnCard.name));
  dialog.innerHTML=`<form method="dialog"><button type="submit" class="card-zoom-close" aria-label="${esc(t('closeCard'))}">×</button></form>
    <img src="${esc(drawnCard.image||deck.placeholder)}" alt="${esc(l(drawnCard.name))}">`;
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  app.append(dialog);
  dialog.showModal();
}
function dailyContent(id,extended=false){const c=card(id),m=meanings[id];if(!c)return '';return `${image(c)}<h2 class="card-name">${esc(l(c.name))}</h2>${panel(t('advice'),`<p>${txt(l(m?.advice))}</p>`)}${l(m?.reflection)?panel(t('reflection'),`<p>${esc(l(m.reflection))}</p>`):''}${extended?panel(t('extended'),`<p>${txt(l(m?.extended))}</p>`):btn(t('extended'),'extended','','quiet')}`}
const replayDailyReveal=new URLSearchParams(location.search).get('reveal-preview')==='1';
let previewCardOpened=false;
function dailyScreen(){
  const day=today();
  const id=replayDailyReveal&&!previewCardOpened?null:state.daily[day];
  const hero=id?dailyContent(id,views.daily===true)+btn(t('share'),'share','daily:'+day,'primary'):`<div class="daily-card-cover">${image(null)}<button type="button" class="daily-cover-action" data-action="daily-open" aria-label="${esc(t('open'))}"><span class="primary daily-cover-label">${esc(t('openCover'))}</span></button></div>`;
  const replay=id&&replayDailyReveal
    ?btn(state.lang==='ru'?'Показать рубашку':'Show card back','daily-replay','','quiet'):'';
  return `<div class="hero">${hero}${replay}</div>`;
}
function historyRow(h){
  const isDaily=h.type==='daily';
  const inHistory=tab==='history';
  const name=isDaily?(inHistory?t('daily'):l(card(h.cards[0])?.name)):l(spreads.find(s=>s.id===h.spread)?.name);
  const customName=isDaily?'':h.spread==='work'?workResultTitle(h):spreadDisplayName(h);
  const previews=inHistory?h.cards.map(id=>{
    const c=card(id);
    return c?`<img src="${esc(c.image||deck.placeholder)}" alt="${esc(l(c.name))}" width="26" height="44" loading="lazy">`:'';
  }).join(''):'';
  return `<button class="row" data-action="record" data-value="${esc(h.id)}"><span class="history-entry-name"><strong>${esc(customName||name)}</strong>${customName&&h.spread!=='work'?`<small>${esc(name)}</small>`:''}${inHistory?'':`<small>${esc(date(h.date))}</small>`}</span>${previews?`<span class="history-previews">${previews}</span>`:''}<span aria-hidden="true">›</span></button>`;
}
function spreadGrid(spread,ids,revealed=null){
  return `<div class="eyebrow">${revealed?.length??spread.count} / ${spread.count}</div><div class="spread-grid">${spread.order.map((pid,index)=>{
    const position=spread.positions.find(item=>item.id===pid);
    const visible=revealed===null||revealed.includes(index);
    const revealedCard=visible?card(ids[index]):null;
    const reveal=visible?null:{index,position:l(position.name)};
    return `<div><small>${esc(l(position.name))}</small>${image(revealedCard,true,reveal)}${revealedCard?`<strong>${esc(l(revealedCard.name))}</strong>`:''}</div>`;
  }).join('')}</div>`;
}
const spreadName=entry=>typeof entry?.name==='string'?entry.name.trim():'';
const isNamedSpread=id=>id==='relationships'||id==='work';
function spreadDisplayName(entry){
  if(spreadName(entry))return spreadName(entry);
  if(!isNamedSpread(entry.spread)||!Number.isSafeInteger(entry.unnamedNumber)||entry.unnamedNumber<1)return '';
  const label=entry.spread==='work'?l(spreads.find(item=>item.id==='work')?.name):t('unnamedRelationship');
  return `${label} ${entry.unnamedNumber}`;
}
function workResultTitle(entry){
  const name=spreadName(entry);
  return name?t('workResultTitle').replace('{name}',()=>name):spreadDisplayName(entry);
}
function spreadResult(h,showGrid=false){
  const spread=spreads.find(item=>item.id===h.spread);
  if(!spread)return '';
  const hasMeaningFallback=['relationships','work'].includes(spread.id);
  const grid=showGrid?spreadGrid(spread,h.cards):'';
  const readings=spread.order.map((pid,index)=>{
    const drawnCard=card(h.cards[index]);
    const position=spread.positions.find(item=>item.id===pid);
    const interpretation=l(positionTexts[drawnCard?.id]?.positions?.[spread.id]?.[pid]);
    const fallback=hasMeaningFallback?l(meanings[drawnCard?.id]?.meaning):'';
    const text=`<h3>${esc(l(drawnCard?.name))}</h3><p>${txt(interpretation||fallback)}</p>`;
    return panel(l(position.name),showGrid?text:`<div class="result-card">${image(drawnCard,true)}<div>${text}</div></div>`);
  }).join('');
  const name=spreadDisplayName(h);
  const customName=spread.id==='work'?workResultTitle(h):name&&spread.id==='relationships'?t('relationshipResultTitle').replace('{name}',()=>name):name;
  return `${customName?`<h2 class="spread-saved-name">${esc(customName)}</h2>`:''}${grid}${showGrid?'':`<p class="eyebrow">${esc(date(h.date))}</p>`}${readings}${btn(t('share'),'share',h.id,'primary')}`;
}
function spreadNameField(view){
  const name=view.name??(state.session?.spread===view.id?spreadName(state.session):'');
  const label=t(view.id==='work'?'workTopic':'spreadName');
  const help=t(view.id==='work'?'workTopicHelp':'spreadNameHelp');
  return `<section class="panel spread-name-field">
    <input id="spread-name" type="text" placeholder="${esc(label)}" aria-label="${esc(label)}" maxlength="80" value="${esc(name)}" aria-describedby="spread-name-help">
    <p id="spread-name-help">${esc(help)}</p>
  </section>`;
}
const spreadArtwork={
  relationships:{file:'dating.png',width:430,height:384},
  work:{file:'work.png',width:476,height:392}
};
function spreadCatalog(){
  const entries=spreads.filter(spread=>spread.id!=='three-cards').map(spread=>{
    const art=spreadArtwork[spread.id];
    const illustration=art?`<img class="catalog-art" src="assets/ui/${art.file}" width="${art.width}" height="${art.height}" alt="">`:'';
    return `<button type="button" class="catalog panel${art?' catalog-illustrated':''}" data-action="spread-detail" data-value="${esc(spread.id)}">
      <span class="catalog-title">${esc(l(spread.name))}</span>
      <span class="catalog-description">${esc(l(spread.description))}</span>
      ${illustration}
    </button>`;
  });
  return `<div class="spread-catalog">${entries.join('')}</div>`;
}
function spreadScreen(){const v=views.spreads;if(v?.record){const h=state.history.find(h=>h.id===v.record);return h?spreadResult(h,true):''};const s=spreads.find(s=>s.id===v?.id);if(!s)return spreadCatalog();if(v.session&&state.session?.spread===s.id){const a=state.session;return spreadGrid(s,a.cards,a.revealed)+btn(t('next'),'reveal','','primary')};return (isNamedSpread(s.id)?'':`<p>${esc(l(s.description))}</p>`)+panel(t('position'),s.order.map((pid,index)=>`<p class="spread-position"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true">${cardOutline}<text x="12" y="12" text-anchor="middle" dominant-baseline="central" fill="currentColor" stroke="none" font-size="9">${index+1}</text></svg>${esc(l(s.positions.find(p=>p.id===pid).name))}</p>`).join(''))+(isNamedSpread(s.id)?spreadNameField(v):`<section class="panel spread-instructions"><p>${esc(t('spreadQuestionIntro'))}</p></section>`)+btn(state.session?.spread===s.id?t('resume'):t('start'),'start',s.id,'primary')}
function historyScreen(){
  const h=state.history.find(record=>record.id===views.history);
  if(h)return h.type==='spread'?spreadResult(h):`<p>${esc(date(h.date))}</p>`+dailyContent(h.cards[0],views.daily===true)+btn(t('share'),'share',h.id,'primary');
  if(!state.history.length)return `<section class="panel"><p>${esc(t('empty'))}</p></section>`;

  const days={};
  for(const record of state.history)(days[record.date]??=[]).push(record);
  return Object.keys(days).sort().reverse().map(day=>
    `<section class="panel"><h2 class="history-date"><time datetime="${esc(day)}">${esc(date(day))}</time></h2>${days[day].map(historyRow).join('')}</section>`
  ).join('');
}
function availableTimeZones(){
  try { if(typeof Intl.supportedValuesOf==='function')return Intl.supportedValuesOf('timeZone'); } catch {}
  return ['Europe/Moscow','Europe/London','America/New_York','Asia/Tokyo'];
}
const aboutPages=['importantInfo','spreadAccess'];
function settingsScreen(){
  const v=views.settings;
  if(v==='support'){
    const channel='https://t.me/victoriantarotsupport';
    return `<section class="panel"><p>${esc(t('noSupport'))}</p>
      <a class="primary support-link" href="${channel}?direct" target="_blank" rel="noopener" data-action="support-chat">${esc(t('writeSupport'))}</a></section>`;
  }
  const paragraphs=key=>t(key).split('\n\n').map(text=>`<p>${esc(text)}</p>`).join('');
  if(v==='about'){
    const links=aboutPages.map(page=>`<button type="button" class="row" data-action="settings-view" data-value="${page}"><span>${esc(t(page+'Title'))}</span><span aria-hidden="true">›</span></button>`).join('');
    return `<img class="about-logo" src="assets/tarot_icon.png" alt="" width="256" height="256">`+
      panel(t('about'),paragraphs('notice'))+`<section class="panel">${links}</section>`;
  }
  if(aboutPages.includes(v))return `<section class="panel">${paragraphs(v)}</section>`;
  const zones=[...new Set([state.zone,'UTC',...availableTimeZones()])];return `<img class="settings-illustration" src="assets/ui/lvt-group.png" width="744" height="613" alt=""><p>${esc([user?.first_name,user?.last_name].filter(Boolean).join(' ')||t('guest'))}</p><section class="panel"><label>${t('language')}<select id="language"><option value="ru" ${state.lang==='ru'?'selected':''}>Русский</option><option value="en" ${state.lang==='en'?'selected':''}>English</option></select></label><label>${t('zone')}<select id="zone">${zones.map(z=>`<option ${z===state.zone?'selected':''}>${esc(z)}</option>`).join('')}</select></label></section>`+panel(t('deck'),`<a class="row deck-link" href="cards-preview.html?lang=${state.lang}"><span>${esc(t('aboutTitle'))}</span><span aria-hidden="true">›</span></a>`)+panel(t('support'),btn(t('support'),'settings-view','support','row')+btn(t('about'),'settings-view','about','row'))}
function screenTitle(){
  if(tab==='settings'&&aboutPages.includes(views.settings))return t(views.settings+'Title');
  if(tab==='settings'&&['about','support'].includes(views.settings))return t(views.settings);
  if(tab==='spreads'||tab==='history'){
    const view=views[tab];
    const recordId=tab==='history'?view:view?.record;
    const record=recordId?state.history.find(h=>h.id===recordId):null;
    if(record?.type==='daily')return t('daily');
    const spreadId=record?.spread??(tab==='spreads'?view?.id:null);
    return l(spreads.find(s=>s.id===spreadId)?.name)||t(tab);
  }
  return t(tab);
}
function screenHeader(){
  const leading=tab!=='daily'&&views[tab]
    ?`<button type="button" class="app-icon header-back" data-action="back" aria-label="${esc(t('back'))}"><span aria-hidden="true">←</span></button>`
    :'';
  return `<header class="screen-header">${leading}${title(screenTitle())}</header>`;
}
const onboardingParams=new URLSearchParams(location.search);
const onboardingPreview=onboardingParams.get('onboarding-preview')==='1';
const onboardingPreviewLanguage=onboardingParams.get('lang')==='en'?'en':'ru';
const onboardingFadeLayers='.onboarding-art,.onboarding-brand,.onboarding-copy h1,.onboarding-copy p';
const onboardingKey=key+'.onboarding.v1';
const onboardingSlides=[
  {kind:'daily', image:'hero.jpg',width:786,height:660,title:'onboardingTitle',description:'onboardingDescription'},
  {kind:'relationships',image:'relationships.png',width:786,height:736,title:'onboardingRelationshipsTitle',description:'onboardingRelationshipsDescription'},
  {kind:'work',image:'work.png',width:786,height:700,title:'onboardingWorkTitle',description:'onboardingWorkDescription'}
];
const onboardingSlideCount=onboardingSlides.length;
let onboardingIndex=0;
let onboardingShown=false;
let lastTrackedOnboardingSlide=-1;
let onboardingDismissed=false;
let onboardingTransitionAssets;
let onboardingTransitionPending=false;
function shouldShowOnboarding(){
  if(onboardingDismissed)return false;
  if(onboardingPreview)return true;
  if(location.hash==='#settings'||replayDailyReveal)return false;
  if(onboardingShown)return true;
  try{return store?.getItem(onboardingKey)!=='1'}catch{return true}
}
function trackOnboarding(eventType){
  if(onboardingPreview)return;
  track(eventType,{
    slide_number:onboardingIndex+1,
    slide_id:onboardingSlides[onboardingIndex].kind,
    language:state.lang
  });
}
function renderOnboarding(){
  if(!onboardingShown){
    onboardingShown=true;
    if(!onboardingPreview){
      try{store?.setItem(onboardingKey,'1')}catch{}
    }
  }
  if(!onboardingTransitionAssets){
    onboardingTransitionAssets=['relationships.png','work.png','logo.png'].map(file=>{
      const image=new Image();
      image.src='assets/onboarding/'+file;
      return image.decode().then(()=>image,()=>null);
    });
  }
  const slide=onboardingSlides[onboardingIndex];
  const language=onboardingPreview?onboardingPreviewLanguage:state.lang;
  const copy=locales[language];
  const progress=copy.onboardingProgress.replace('{current}',String(onboardingIndex+1)).replace('{total}',String(onboardingSlideCount));
  const dots=Array.from({length:onboardingSlideCount},(_,index)=>index===onboardingIndex?'<span class="is-current"></span>':'<span></span>').join('');
  document.documentElement.lang=language;
  nav.hidden=true;
  app.classList.add('app-onboarding');
  app.innerHTML=`<main class="onboarding onboarding--${slide.kind}" aria-labelledby="onboarding-title">
    <div class="onboarding-hero" aria-hidden="true">
      ${slide.kind!=='daily'?'<img class="onboarding-brand" src="assets/onboarding/logo.png" alt="" width="800" height="534">':''}
      <img class="onboarding-lace" src="assets/onboarding/top.png" alt="" width="786" height="370">
      <img class="onboarding-art" src="assets/onboarding/${slide.image}" alt="" width="${slide.width}" height="${slide.height}">
    </div>
    <div class="onboarding-panel">
      <div class="onboarding-copy">
        <h1 id="onboarding-title">${esc(copy[slide.title])}</h1>
        <img class="onboarding-divider" src="assets/onboarding/line.svg" alt="" width="184" height="23">
        <p>${esc(copy[slide.description])}</p>
      </div>
      <div class="onboarding-actions">
        <button type="button" class="onboarding-start" data-action="onboarding-start">${esc(copy[onboardingIndex<onboardingSlides.length-1?'onboardingNext':'onboardingStart'])}</button>
        <div class="onboarding-progress" role="img" aria-label="${esc(progress)}">
          ${dots}
        </div>
        <button type="button" class="onboarding-skip" data-action="onboarding-skip">${esc(copy.onboardingSkip)}</button>
      </div>
    </div>
  </main>`;
  if(lastTrackedOnboardingSlide!==onboardingIndex){
    lastTrackedOnboardingSlide=onboardingIndex;
    trackOnboarding('onboarding_slide_viewed');
  }
}
async function advanceOnboarding(skip=false){
  const next=onboardingIndex+1;
  const hasNext=!skip&&next<onboardingSlides.length;
  let animate=false;
  if(hasNext){
    if(onboardingTransitionPending)return;
    onboardingTransitionPending=true;
    const [image]=await Promise.all([onboardingTransitionAssets[next-1],onboardingTransitionAssets[2]]);
    animate=!onboardingDismissed&&Boolean(image)&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(animate){
      const layers=app.querySelectorAll(onboardingFadeLayers);
      await Promise.allSettled([...layers].map(layer=>layer.animate(
        [{opacity:1},{opacity:0}],{duration:160,easing:'ease-in',fill:'forwards'}
      ).finished));
    }
    onboardingTransitionPending=false;
    if(onboardingDismissed)return;
  }
  if(hasNext){
    onboardingIndex++;
  }else{
    onboardingDismissed=true;
    trackOnboarding(skip?'onboarding_skipped':'onboarding_completed');
    tab=launchTab;
  }
  render();
  if(animate){
    for(const layer of app.querySelectorAll(onboardingFadeLayers)){
      layer.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'});
    }
  }
  window.scrollTo(0,0);
  const heading=app.querySelector('h1');
  if(heading){heading.tabIndex=-1;heading.focus()}
}
function render(){lastDay=today();if(pruneHistory(state,lastDay))storageOK=save(store,key,state);if(shouldShowOnboarding()){renderOnboarding();return}app.classList.remove('app-onboarding');nav.hidden=false;document.documentElement.lang=state.lang;app.innerHTML=`${screenHeader()}<main${tab==='daily'?' class="daily-screen"':''}>${({daily:dailyScreen,spreads:spreadScreen,history:historyScreen,settings:settingsScreen}[tab])()}${!storageOK?`<p role="alert">${t('storageError')}</p>`:''}</main><footer class="app-footer">
    <img class="footer-logo" src="assets/ui/logo-h.png" width="496" height="134" alt="">
    <div class="deck-name">© ${esc(l(deck.name))}</div>${esc(deck.copyright)}
  </footer>`;nav.innerHTML=tabs.map(key=>{const k=key==='profile'?'settings':key;return `<button data-action="tab" data-value="${k}" ${tab===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3">${icons[k]??icons[key]}</svg><span>${t(k)}</span></button>`}).join('');}
function record(h){if(!state.history.some(x=>x.id===h.id))state.history.unshift(h)}
async function share(id){
  const day=id.startsWith('daily:')?id.slice('daily:'.length):null;
  const dailyCard=day&&state.daily[day];
  const h=state.history.find(x=>x.id===id)??(dailyCard?{date:day,cards:[dailyCard]}:null);
  if(!h)return;
  const text=[l(deck.name),date(h.date),...h.cards.map(id=>l(card(id)?.name))].join('\n');try{if(navigator.share){await navigator.share({text});return}await navigator.clipboard.writeText(text);alert(t('copied'))}catch{if(!navigator.share)prompt(t('shareFail'),text)}}
function animateCard(element){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  return element?.animate?.([{transform:'rotateY(90deg)'},{transform:'rotateY(0)'}],{duration:450});
}

async function animateRevealWithHand(art, drawnCard, speed=1){
  const face=art?.querySelector('img');
  if(!face?.animate||!drawnCard?.image||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;

  const hand=new Image();
  hand.src='assets/reveal-hand.webp';
  hand.alt='';
  const nextFace=new Image();
  nextFace.src=drawnCard.image;
  try{
    await Promise.all([hand.decode(),nextFace.decode()]);
  }catch{
    return false;
  }
  if(!art.isConnected)return false;

  const cardBody=document.createElement('span');
  cardBody.className='daily-reveal-card';
  nextFace.className='daily-reveal-front';
  nextFace.alt=l(drawnCard.name);
  face.replaceWith(cardBody);
  cardBody.append(face,nextFace);
  const gesture=document.createElement('span');
  gesture.className='reveal-hand';
  gesture.setAttribute('aria-hidden','true');
  gesture.append(hand);
  art.append(gesture);

  const cardBounds=art.getBoundingClientRect();
  const x=innerWidth-cardBounds.left-cardBounds.width*.6+16;
  const y=cardBounds.height*.22;
  const offscreen=`${x}px ${y}px`;
  const duration=2600/speed;
  const revealStart=1420/speed;
  const reach=gesture.animate([
    {translate:offscreen,offset:0,easing:'ease-in-out'},
    {translate:'0px 0px',offset:revealStart/duration,easing:'ease-in-out'},
    {translate:offscreen,offset:1}
  ],{duration,fill:'both'});
  const flip=cardBody.animate([
    {transform:'rotateY(0)',easing:'ease-in'},
    {transform:'rotateY(-90deg)',easing:'ease-out'},
    {transform:'rotateY(-180deg)'}
  ],{delay:revealStart,duration:1000/speed,fill:'both'});
  try{
    await Promise.all([reach.finished,flip.finished]);
    return true;
  }catch{
    return false;
  }finally{
    gesture.remove();
  }
}

async function revealDailyCard(button){
  button.disabled=true;
  const day=today();
  const id=daily(state,cards,day);
  if(!state.history.some(entry=>entry.id==='daily:'+day)){
    track('daily_card_revealed');
    record({id:'daily:'+day,type:'daily',date:day,cards:[id]});
    persist();
  }
  const art=app.querySelector('.daily-screen .card-art');
  const animated=await animateRevealWithHand(art,card(id));
  previewCardOpened=true;
  if(tab==='daily'&&art?.isConnected){
    render();
    if(!animated)animateCard(app.querySelector('.hero .card-art'));
  }
}

let revealingSpread=false;
async function revealSpreadCard(value){
  const session=state.session;
  if(revealingSpread||tab!=='spreads'||!views.spreads?.session||session?.spread!==views.spreads.id)return;
  const spread=spreads.find(item=>item.id===session.spread);
  if(!spread)return;

  const index=value===''?session.cards.findIndex((_,index)=>!session.revealed.includes(index)):Number(value);
  if(!Number.isInteger(index)||index<0||index>=spread.count||session.revealed.includes(index))return;

  revealingSpread=true;
  for(const button of app.querySelectorAll('[data-action="reveal"]'))button.disabled=true;
  session.revealed.push(index);
  const art=app.querySelectorAll('.spread-grid .card-art')[index];
  if(session.revealed.length===spread.count){
    const result={id:'spread:'+(globalThis.crypto?.randomUUID?.()??Date.now()),type:'spread',spread:spread.id,date:today(),cards:session.cards};
    const name=spreadName(session);
    if(name){
      result.name=name;
    }else if(isNamedSpread(spread.id)){
      const unnamedToday=state.history.filter(entry=>entry.spread===spread.id&&entry.date===result.date&&Number.isSafeInteger(entry.unnamedNumber));
      result.unnamedNumber=Math.max(0,...unnamedToday.map(entry=>entry.unnamedNumber))+1;
    }
    record(result);
    track('spread_completed',{spread_type:spread.id,card_count:spread.count});
    state.session=null;
    views.spreads={record:result.id};
  }
  persist();

  let animated;
  try{
    animated=await animateRevealWithHand(art,card(session.cards[index]),1.75);
  }finally{
    revealingSpread=false;
  }
  if(tab==='spreads'&&art?.isConnected){
    render();
    if(!animated)animateCard(app.querySelectorAll('.spread-grid .card-art')[index]);
  }
}

document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||!locales)return;const a=b.dataset.action,v=b.dataset.value;if(a==='onboarding-start'||a==='onboarding-skip'){advanceOnboarding(a==='onboarding-skip');return}if(a==='support-chat'){
  if(telegram?.initData&&typeof telegram.openTelegramLink==='function'){
    try{telegram.openTelegramLink(b.href);e.preventDefault()}catch{}
  }
  return;
}if(a==='card-zoom'){showCardZoom(v);return}if(a==='share'){await share(v);return}if(a==='tab'){tab=v==='profile'?'settings':v;if(tab==='daily')track('daily_screen_viewed');if(tab==='spreads')track('spread_list_viewed');window.scrollTo(0,0)}if(a==='back'){views[tab]=tab==='settings'&&aboutPages.includes(views.settings)?'about':null;window.scrollTo(0,0)}if(a==='daily-open'){await revealDailyCard(b);return}if(a==='daily-replay'){previewCardOpened=false;render();return}if(a==='extended'){
  if(tab==='daily')track('daily_extended_clicked');
  views.daily=true;
}if(a==='spread-detail')views.spreads={id:v};if(a==='start'){const s=spreads.find(s=>s.id===v);if(!s)return;track('spread_started',{spread_type:s.id});if(state.session?.spread!==v)state.session={spread:v,cards:draw(cards,s.count),revealed:[]};const name=app.querySelector('#spread-name');if(name)state.session.name=name.value.trim();views.spreads={id:v,session:true}}if(a==='reveal'){await revealSpreadCard(v);return}if(a==='record'){tab='history';views.history=v;window.scrollTo(0,0)}if(a==='settings-view'){views.settings=v;window.scrollTo(0,0)}persist();render()});
app.addEventListener('input',e=>{
  if(e.target.id==='spread-name')views.spreads.name=e.target.value;
});
document.addEventListener('change',e=>{if(e.target.id==='language')state.lang=e.target.value;else if(e.target.id==='zone')state.zone=e.target.value;else return;persist();render()});document.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&deck&&!e.target.src.endsWith(deck.placeholder)){e.target.src=deck.placeholder;e.target.alt=t('placeholder')}},true);
async function boot(){[locales,deck,cards,meanings,positionTexts,spreads]=await Promise.all([Promise.all(['ru','en'].map(x=>get(`locales/${x}.json`))).then(([ru,en])=>({ru,en})),get('content/deck/deck.config.json'),get('content/deck/cards.json'),get('content/interpretations/daily.json'),get('content/interpretations/spreads.json'),get('content/spreads/spreads.config.json').then(a=>Promise.all(a.map(get)))]);const ids=new Set(cards.map(c=>c.id));if(ids.size!==deck.count||cards.length!==deck.count)throw Error('Invalid deck');for(const [d,id] of Object.entries(state.daily))if(!ids.has(id))delete state.daily[d];state.history=state.history.filter(h=>h.cards.every(id=>ids.has(id))&&(h.type==='daily'?h.cards.length===1:spreads.some(s=>s.id===h.spread&&s.count===h.cards.length)));if(state.session&&!spreads.some(s=>s.id===state.session.spread&&s.count===state.session.cards.length&&state.session.cards.every(id=>ids.has(id))&&state.session.revealed>=0&&state.session.revealed<s.count))state.session=null;persist();init();if(tab==='daily')track('daily_screen_viewed');render();setInterval(()=>{if(today()!==lastDay)render()},15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&today()!==lastDay)render()})}boot().catch(err=>{console.error(err);app.textContent='Не удалось загрузить приложение / Unable to load app. Use HTTP hosting.'});

// Ensure Settings tab is reliably clickable
document.addEventListener('click', (e)=>{ const btn = e.target.closest('[data-action=\"tab\"]'); if(!btn) return; const v = btn.dataset.value; if(v==='settings' && typeof tab !== 'undefined' && tab!=='settings'){ tab='settings'; render(); } });
