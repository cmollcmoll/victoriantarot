import {load} from './storage.js';

const grid=document.querySelector('#cards-grid');
const lightbox=document.querySelector('#lightbox');
const lightboxImage=document.querySelector('#lightbox-image');
const lightboxCaption=document.querySelector('#lightbox-caption');
const requestedLanguage=new URLSearchParams(location.search).get('lang');
let store;
try{store=localStorage}catch{}
const language=['ru','en'].includes(requestedLanguage)?requestedLanguage:
  load(store,'lvt.v1.guest').lang??(navigator.language.startsWith('ru')?'ru':'en');
document.documentElement.lang=language;

const labels={
  ru:{deck:'Колода',name:'Позднее викторианское Таро',back:'Назад',dialog:'Увеличенное изображение карты',close:'Закрыть',previous:'Предыдущая карта',next:'Следующая карта',zoom:'Увеличить',error:'Не удалось загрузить карты. Откройте страницу через HTTP-сервер.'},
  en:{deck:'Deck',name:'Late Victorian Tarot',back:'Back',dialog:'Enlarged card image',close:'Close',previous:'Previous card',next:'Next card',zoom:'Enlarge',error:'Unable to load cards. Open the page through an HTTP server.'}
}[language];
document.title=`${labels.deck} · ${labels.name}`;
document.querySelector('.screen-header h1').textContent=labels.deck;
document.querySelector('.deck-name').textContent='© '+labels.name;
for(const [selector,label] of Object.entries({
  '.header-back':labels.back,'#lightbox':labels.dialog,'#close-lightbox':labels.close,
  '#previous-card':labels.previous,'#next-card':labels.next
}))document.querySelector(selector).setAttribute('aria-label',label);

const cards=[];
let currentIndex=-1;

const esc=value=>String(value??'').replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const categoryName={ru:{major:'Старшие арканы',wands:'Жезлы',cups:'Кубки',swords:'Мечи',pentacles:'Пентакли'},en:{major:'Major Arcana',wands:'Wands',cups:'Cups',swords:'Swords',pentacles:'Pentacles'}};

function cardTitle(card){return card.name?.[language]??card.name?.ru??card.id}
function render(){
  grid.innerHTML=cards.map((card,index)=>`<article class="card-tile">
    <button type="button" data-index="${index}" aria-label="${labels.zoom}: ${esc(cardTitle(card))}">
      <img src="${esc(card.image)}" alt="${esc(cardTitle(card))}" loading="lazy">
      <span class="card-name">${esc(cardTitle(card))}</span>
    </button>
  </article>`).join('');
}
function show(index){
  currentIndex=(index+cards.length)%cards.length;
  const card=cards[currentIndex];
  lightboxImage.src=card.image;
  lightboxImage.alt=cardTitle(card);
  lightboxCaption.textContent=`${cardTitle(card)} · ${categoryName[language]?.[card.category]??card.category}`;
  lightbox.hidden=false;
  document.body.style.overflow='hidden';
  document.querySelector('#close-lightbox').focus();
}
function hide(){lightbox.hidden=true;document.body.style.overflow='';currentIndex=-1}

grid.addEventListener('click',event=>{const button=event.target.closest('[data-index]');if(button)show(Number(button.dataset.index))});
document.querySelector('#close-lightbox').addEventListener('click',hide);
document.querySelector('#previous-card').addEventListener('click',()=>show(currentIndex-1));
document.querySelector('#next-card').addEventListener('click',()=>show(currentIndex+1));
lightbox.addEventListener('click',event=>{if(event.target===lightbox)hide()});
document.addEventListener('keydown',event=>{if(lightbox.hidden)return;if(event.key==='Escape')hide();if(event.key==='ArrowLeft')show(currentIndex-1);if(event.key==='ArrowRight')show(currentIndex+1)});

fetch('content/deck/cards.json').then(response=>{if(!response.ok)throw Error('cards');return response.json()}).then(data=>{cards.push(...data);render()}).catch(()=>{grid.textContent=labels.error});
