import { Map as StreetMap, LngLatBounds, setWorkerUrl, Popup } from 'maplibre-gl';
import type { HubMapProps } from './HubMap';
import type { NativeMap } from './naver-boarding.mjs';

export function mountOpen(host: HTMLDivElement, {center,stops,nearby}: HubMapProps, en:boolean,
    hooks:{fail:()=>void;ready:()=>void;move:()=>void}): NativeMap {
  setWorkerUrl('/vendor/maplibre-gl-worker-6.14.0.mjs');
  const map = new StreetMap({container:host,style:'https://tiles.openfreemap.org/styles/liberty',
    center,zoom:14.3,attributionControl:false,dragRotate:false,pitchWithRotate:false,
    canvasContextAttributes:{preserveDrawingBuffer:navigator.maxTouchPoints>0},
    locale:{'Map.Title':en?'Boarding stops':'승차 정류장 위치'}});
  map.touchZoomRotate.disableRotation();
  let disposed=false;
  const bounds=new LngLatBounds();
  for(const p of stops)bounds.extend([p.lon,p.lat]);
  const fit=()=>{map.fitBounds(bounds,{maxZoom:16.8,padding:{top:54,bottom:60,left:50,right:50},duration:0})};
  map.on('error',()=>{ if(!disposed&&!map.getStyle()?.layers?.length)hooks.fail() });
  map.on('webglcontextlost',hooks.fail);
  map.on('move',hooks.move);
  map.once('load',()=>{
    if(disposed)return;
    try{
      if(!map.queryRenderedFeatures().some(f=>f.geometry)){ hooks.fail();return; }
      for (const layer of map.getStyle().layers ?? []) {
        if (layer.type !== 'symbol' || !map.getLayoutProperty(layer.id, 'text-field')) continue;
        map.setLayoutProperty(layer.id, 'text-field', ['coalesce', ['get', en?'name:en':'name:ko'], ['get', 'name']]);
      }
      map.addSource('nb-nearby', { type: 'geojson', data: { type: 'FeatureCollection', features: nearby.map((s) => ({ type: 'Feature', properties: { name: s.name, arsId: s.arsId }, geometry: { type: 'Point', coordinates: [s.lon, s.lat] } })) } });
      map.addLayer({ id: 'nb-nearby', type: 'circle', source: 'nb-nearby', paint: { 'circle-radius': 3.5, 'circle-color': '#0A0F1E', 'circle-stroke-color': '#8A93A8', 'circle-stroke-width': 1.5, 'circle-opacity': 0.9 } });
      map.on('click', 'nb-nearby', (e) => { const f = e.features?.[0]; if (!f) return; new Popup({ offset: 8, closeButton: false }).setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).setText(`${f.properties.name} · ${f.properties.arsId}`).addTo(map); });
      map.on('mouseenter', 'nb-nearby', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'nb-nearby', () => { map.getCanvas().style.cursor = ''; });
      hooks.ready();
    }catch{hooks.fail()}
  });
  fit();
  return {
    project:p=>map.project([p.lon,p.lat]),fit,resize:()=>{map.resize()},
    focus:p=>{map.jumpTo({center:[p.lon,p.lat]})},zoom:d=>{map.setZoom(map.getZoom()+d)},
    destroy:()=>{disposed=true;map.remove()}
  };
}