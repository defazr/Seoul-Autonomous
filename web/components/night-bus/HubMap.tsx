'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {useLocale} from 'next-intl';
import {Link} from '../../i18n/navigation';
import {needsPinReview} from '../../lib/v2/map-links';
import {BoardingPins} from './BoardingPins';
import {boardingName, boardingDirection} from './boardingNames';
import {mountNaver, type NativeMap} from './naver-boarding.mjs';
import 'maplibre-gl/dist/maplibre-gl.css';
import styles from './HubMap.module.css';

type Stop={arsId:string; name:string; lon:number; lat:number};
export type HubMapProps={
  center:[number,number];
  allStops:(Stop & {lines:{no:string;toward:string;label:string}[]})[];
  selected:string;
  focusRequest:number;
  choose:(ars:string)=>void;
  stops:(Stop & {marker:number;lines:{no:string;toward:string;label:string}[]})[];
  nearby:Stop[];
};
type Mode='light'|'dark'|'open';
type Status='loading'|'ready'|'failed';
const icons={
  in:'M4 12h16M12 4v16',out:'M4 12h16',
  reset:'M3 4v6h6M4 10a8.5 8.5 0 1 1 1.5 7',
  full:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',close:'M5 5l14 14M19 5L5 19'
};
const inside=(p:{x:number;y:number},host:HTMLElement)=>p.x>=12&&p.y>=12&&p.x<=host.clientWidth-12&&p.y<=host.clientHeight-32;

export default function HubMap(props:HubMapProps){
  const {selected,choose,stops,focusRequest}=props;
  const locale=useLocale()==='en'?'en':'ko', en=locale==='en';
  const t=(ko:string,eng:string)=>en?eng:ko;
  const frame=useRef<HTMLDivElement>(null),base=useRef<HTMLDivElement>(null);
  const instance=useRef<NativeMap|null>(null);
  const [mode,change]=useState<Mode>('light');
  const [status,statusTo]=useState<Status>('loading');
  const [full,expand]=useState(false);
  const [revision,redraw]=useState(0);
  const [visible,show]=useState(false);
  const [all]=useState(()=>({...props,stops:props.allStops.map((p,i)=>({...p,marker:i+1})).filter(p=>!needsPinReview(p.arsId)),
    nearby:props.nearby.filter(p=>!needsPinReview(p.arsId))}));
  const chosen=stops.find(p=>p.arsId===selected&&!needsPinReview(p.arsId));
  const active=useRef(chosen);
  const ready=status==='ready';
  const unavailable=status==='failed';

  useEffect(()=>{
    const box=frame.current;
    if(!box)return;
    if(!('IntersectionObserver' in window)){queueMicrotask(()=>show(true));return}
    const observer=new IntersectionObserver(events=>{
      if(events.some(e=>e.isIntersecting)){observer.disconnect();show(true)}
    });
    observer.observe(box);
    return ()=>observer.disconnect();
  },[]);

  useEffect(()=>{
    if(!visible||!base.current||unavailable)return;
    const target=base.current;
    const mount=document.createElement('div');
    mount.style.cssText='width:100%;height:100%';
    target.replaceChildren(mount);
    const life=new AbortController(),{signal}=life;
    let map:NativeMap|undefined, animation=0,sizing=0,w=0,h=0,failed=false,loaded=false;
    const move=()=>{
      if(signal.aborted||animation||!loaded)return;
      animation=requestAnimationFrame(()=>{animation=0;if(!signal.aborted)redraw(n=>n+1)});
    };
    const fail=()=>{
      if(failed||signal.aborted)return;
      failed=true;
      queueMicrotask(()=>{
        if(signal.aborted)return;
        if(mode!=='open'){statusTo('loading');change('open')}
        else {statusTo('failed');expand(false)}
      });
    };
    const timeout=window.setTimeout(fail,15000);
    const hooks={move,fail,ready(){
      if(signal.aborted||failed||loaded)return;
      loaded=true;clearTimeout(timeout);
      if(map){statusTo('ready');move()}
    }};
    const observer=new ResizeObserver(()=>{
      cancelAnimationFrame(sizing);
      sizing=requestAnimationFrame(()=>{
        if(signal.aborted||!map||!target.clientWidth||!target.clientHeight)return;
        const changed=Math.abs(w-target.clientWidth)>24||Math.abs(h-target.clientHeight)>50;
        w=target.clientWidth;h=target.clientHeight;
        try {
          map.resize();
          if(changed){
            if(loaded&&active.current)map.focus(active.current);
            else map.fit();
          }
          move();
        }catch{fail()}
      });
    });
    async function start(){
      if(!all.stops.length){fail();return}
      let next:NativeMap|undefined;
      if(mode==='open'){
        const {mountOpen}=await import('./open-boarding');
        if(signal.aborted||failed)return;
        next=mountOpen(mount,all,en,hooks);
      }else next=await mountNaver(mount,all.stops,locale,mode,hooks,signal);
      if(signal.aborted||failed){next?.destroy();return}
      if(!next){fail();return}
      map=next;instance.current=next;
      w=target.clientWidth;h=target.clientHeight;observer.observe(target);
      if(loaded){statusTo('ready');move()}
    }
    start().catch(fail);
    return ()=>{
      life.abort();clearTimeout(timeout);cancelAnimationFrame(animation);cancelAnimationFrame(sizing);
      observer.disconnect();instance.current=null;
      try{map?.destroy()}finally{mount.remove()}
    };
  },[visible,all,en,locale,mode,unavailable]);

  useEffect(()=>{
    active.current=chosen;
    const m=instance.current;
    if(!ready||!m)return;
    if(chosen && base.current && !inside(m.project(chosen),base.current))m.focus(chosen);
  },[chosen,ready,focusRequest]);
  useEffect(()=>{
    if(!full||!frame.current)return;
    const box=frame.current, outside:HTMLElement[]=[];
    for(let child:HTMLElement|null=box;child&&child!==document.body;child=child.parentElement){
      for(const other of Array.from(child.parentElement?.children??[])){
        if(other!==child&&other instanceof HTMLElement&&!other.inert){other.inert=true;outside.push(other)}
      }
    }
    const close=box.querySelector<HTMLButtonElement>('[data-action=full]');
    close?.focus({preventScroll:true});
    const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false)};
    document.addEventListener('keydown',escape);
    return ()=>{outside.forEach(el=>{el.inert=false});document.removeEventListener('keydown',escape);close?.focus({preventScroll:true})};
  },[full]);

  const project=useCallback((p:{lat:number;lon:number})=>instance.current?.project(p)??{x:-100,y:-100},[]);
  const previousPins=useRef(stops);
  useEffect(()=>{
    if(ready && previousPins.current!==stops)instance.current?.fit();
    previousPins.current=stops;
  },[stops,ready]);
  const action=(key:'in'|'out'|'reset'|'full',label:string)=>
    <button type="button" data-action={key} aria-label={label} title={label} disabled={!ready&&!(key==='full'&&full)} onClick={()=>{
        if(key==='in'){if(chosen)instance.current?.focus(chosen);instance.current?.zoom(1)}
        if(key==='out')instance.current?.zoom(-1);
        if(key==='reset')instance.current?.fit();
        if(key==='full')expand(!full);
      }}>
      <svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={icons[key==='full'&&full?'close':key]} />
      </svg>
    </button>;
  return <div ref={frame} className={styles.frame} data-state={status} data-provider={mode} data-full={full}
    role={full?'dialog':'region'} aria-modal={full||undefined} aria-label={t('승차 정류장 지도','Boarding stops map')}>
    {status!=='failed'&&<div className={styles.bar}>
      <div className={styles.modes} role="group" aria-label={t('지도 색상','Map colours')}>
        {mode==='open'?<span role="status" title={t('네이버지도에 연결되지 않아 대체 지도를 표시합니다','NAVER unavailable. Using the alternative map.')}>OpenFreeMap</span>:
        (['light','dark'] as const).map(s=><button key={s} data-style={s} type="button" aria-pressed={mode===s}
          disabled={!ready} onClick={()=>{if(s!==mode){statusTo('loading');change(s)}}}>
          {s==='light'?t('라이트','Light'):t('다크','Dark')}</button>)}
      </div>
      <div className={styles.actions}>
        {action('in',t('확대','Zoom in'))}
        {action('out',t('축소','Zoom out'))}
        {action('reset',t('전체 위치 보기','Fit all stops'))}
        {action('full',full?t('전체화면 닫기','Close full screen'):t('전체화면으로 보기','Full screen'))}
      </div>
    </div>}
    <div className={styles.surface}>
      <div className={styles.map} ref={base} />
      {ready&&<BoardingPins stops={stops} selected={selected} choose={choose} project={project} revision={revision} en={en}/>}
      {!ready&&<div className={styles.wait} role="status">
        {status==='failed'?t('지도 연결에 실패했습니다. 아래 목록에서 정류장 번호와 방면을 확인하세요.','Map unavailable. Check stop IDs and directions in the list.'):
          t('지도를 불러오는 중입니다. 승차 목록은 먼저 이용하실 수 있어요.','Loading map. The boarding list is already available.')}
        {!full&&<a href="#boarding-stops">{t('승차 목록 보기 ↓','View boarding stops ↓')}</a>}
      </div>}
    </div>
    {mode==='open'&&status!=='failed'&&<div className={styles.sources}>
      <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a>
      <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
    </div>}
    {full&&<div className={styles.summary} aria-live="polite">{chosen?
      <><span><b>{chosen.arsId}</b> {boardingName(chosen.arsId,chosen.name,en)}<br/>
        {chosen.lines.map(l=>l.no+' '+boardingDirection(l,en)).join(' · ')}</span>
        <Link href={'/?fromStop='+chosen.arsId}>{t('여기서 출발','Start here')}</Link></>:
      <span>{t('다섯 자리 번호를 눌러 승차 방면을 확인하세요.','Select a five-digit stop ID to check the direction.')}</span>}</div>}
  </div>
}
