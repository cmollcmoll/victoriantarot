export function load(store,key){let raw;try{raw=JSON.parse(store.getItem(key));}catch{} const base={version:1,lang:null,zone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',daily:{},history:[],session:null};if(raw?.version!==1)return base; if(['ru','en'].includes(raw.lang))base.lang=raw.lang;try{new Intl.DateTimeFormat('en',{timeZone:raw.zone});if(typeof raw.zone==='string')base.zone=raw.zone;}catch{} if(raw.daily&&typeof raw.daily==='object'&&!Array.isArray(raw.daily))base.daily=Object.fromEntries(Object.entries(raw.daily).filter(([k,v])=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&typeof v==='string'));if(Array.isArray(raw.history))base.history=raw.history.filter(x=>x&&typeof x.id==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&['daily','spread'].includes(x.type)&&Array.isArray(x.cards));if(raw.session&&Array.isArray(raw.session.cards)){
  const {cards,revealed}=raw.session;
  if(Array.isArray(revealed)){
    base.session={...raw.session,revealed:[...new Set(revealed.filter(index=>Number.isInteger(index)&&index>=0&&index<cards.length))]};
  }else if(Number.isInteger(revealed)){
    const count=Math.max(0,Math.min(revealed,cards.length));
    base.session={...raw.session,revealed:Array.from({length:count},(_,index)=>index)};
  }
}return base;}
export function save(store,key,state){try{store.setItem(key,JSON.stringify(state));return true;}catch{return false;}}

export function pruneHistory(state,today){
  const cutoff=new Date(today+'T00:00:00Z');
  cutoff.setUTCDate(cutoff.getUTCDate()-29);
  const oldestDay=cutoff.toISOString().slice(0,10);
  const history=state.history.filter(entry=>entry.date>=oldestDay);
  let changed=history.length!==state.history.length;
  state.history=history;
  for(const day of Object.keys(state.daily)){
    if(day<oldestDay){
      delete state.daily[day];
      changed=true;
    }
  }
  return changed;
}
