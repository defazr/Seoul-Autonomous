'use client';

import dynamic from 'next/dynamic';
import {useLocale} from 'next-intl';
import type {HubMapProps} from './HubMap';
import styles from './HubMap.module.css';

function Placeholder(){
  const en=useLocale()==='en';
  return <div className={styles.surface} aria-busy="true"><span className={styles.wait}>
    {en?'Loading map. The boarding list is available.':'지도 준비 중입니다. 승차 목록은 바로 볼 수 있습니다.'}</span></div>;
}
const HubMap=dynamic(()=>import('./HubMap'),{ssr:false,loading:Placeholder});
export default function HubMapLoader(props:HubMapProps){
  return <HubMap key={props.center.join(',')} {...props}/>;
}
