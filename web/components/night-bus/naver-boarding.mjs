const middle=stops=>{
 const axis=k=>{const values=stops.map(s=>s[k]);return (Math.min(...values)+Math.max(...values))/2};
 return {lat:axis('lat'),lon:axis('lon')};
};
// Match both scales in Web Mercator. Fit each pair with room for dots and numbers.
function detail(host,pair){
 const [a,b]=pair, merc=lat=>Math.asinh(Math.tan(lat*Math.PI/180))/(Math.PI*2);
 const dx=Math.abs(a.lon-b.lon)/360,dy=Math.abs(merc(a.lat)-merc(b.lat));
 const size=host.parentElement||host;
 return Math.max(10,Math.min(17,Math.floor(Math.log2(Math.min(Math.max(80,size.clientWidth-108)/dx,Math.max(80,size.clientHeight-100)/dy)/512))));
}
function visibleSurface(host,element,canvas=false){
 const r=element.getBoundingClientRect(),area=host.getBoundingClientRect();
 const w=Math.min(r.right,area.right)-Math.max(r.left,area.left);
 const h=Math.min(r.bottom,area.bottom)-Math.max(r.top,area.top);
 if(!area.width||!area.height||w<=0||h<=0)return false;
 if(canvas?w<area.width*.8||h<area.height*.8:r.width<200||r.height<200)return false;
 for(let node=element;node;node=node.parentElement||node.parentNode){
  const style=getComputedStyle(node);
  if(node.hidden||style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||style.opacity==='0')return false;
  if(node===host)return true;
 }
 return false;
}
const visibleCanvas=(host,canvas)=>canvas?.width>0&&canvas.height>0&&visibleSurface(host,canvas,true);
// NAVER documents tilesloaded as unsupported in GL. We observed the event
// even on a working GL map. It proves neither a fallback nor a drawn frame.
// getOptions('gl') describes configuration only. Also require a visible WebGL
// drawing buffer at idle. No pixel readback or undocumented SDK internals.
function hasGLBuffer(host){
 return Array.from(host.querySelectorAll('canvas')).some(canvas=>{
  if(!visibleCanvas(host,canvas))return false;
  try{
   const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
   return gl&&gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0&&!gl.isContextLost();
  }catch{return false}
 });
}

// One SDK per document. A language change opens a new localized page.
// A failed download or rejected authentication never starts a retry loop.
let sdkJob, authFailure, configJob;
function loadSdk(language,id) {
 if(sdkJob)return sdkJob;
 sdkJob=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  const url=new URL('https://oapi.map.naver.com/openapi/v3/maps.js');
  url.search=new URLSearchParams({ncpKeyId:id,language,submodules:'gl',callback:'onBoardingSdkReady'});
  const fail=()=>{script.remove();reject(new Error('Map SDK unavailable'));authFailure?.()};
  window.navermap_authFailure=fail;
  window.onBoardingSdkReady=()=>{script.remove();resolve(window.naver?.maps)};
  script.onerror=fail;script.src=url.href;script.referrerPolicy='strict-origin';
  document.head.append(script);
 });
 return sdkJob;
}
export async function mountNaver(host,stops,language,style,hooks,abort){
 if(location.protocol!=='https:' && location.hostname!=='localhost')throw Error('Secure origin required');
 configJob??=fetch('/api/boarding-map',{cache:'no-store',credentials:'same-origin',redirect:'error'}).then(r=>r.ok?r.json():{});
 const config=await configJob;
 if(abort.aborted)return;
 const styleId=config[style];
 if(!config.publicId||!styleId)throw Error('Missing public map configuration');
 authFailure=hooks.fail;
 const sdk=await loadSdk(language,config.publicId);
 if(abort.aborted)return;
 if(!sdk)throw Error('SDK unavailable');
 const map=new sdk.Map(host,{center:new sdk.LatLng(middle(stops).lat,middle(stops).lon),zoom:15,gl:true,customStyleId:styleId});
 if(map.getOptions?.('gl')===false){map.destroy();throw Error('GL unavailable')}
 const ll=p=>new sdk.LatLng(p.lat,p.lon);
 const lat=stops.map(p=>p.lat),lng=stops.map(p=>p.lon);
 const bounds=new sdk.LatLngBounds(new sdk.LatLng(Math.min(...lat),Math.min(...lng)),
  new sdk.LatLng(Math.max(...lat),Math.max(...lng)));
 for(const p of stops)bounds.extend(ll(p));
 const project=p=>{
  const projection=map.getProjection(),point=projection.fromCoordToOffset(ll(p));
  const origin=projection.fromCoordToOffset(map.getCenter());
  return {x:point.x-origin.x+host.clientWidth/2,y:point.y-origin.y+host.clientHeight/2};
 };
 const corners=[{lat:Math.min(...lat),lon:Math.min(...lng)},{lat:Math.max(...lat),lon:Math.max(...lng)}];
 const position=(p,z)=>{
  if(typeof map.updateBy==='function')map.updateBy(ll(p),z);
  else {map.setCenter(ll(p));map.setZoom(z,false)}
 };
 // The vector SDK may leave a stop outside its fitted bounds. Check the
 // SDK's actual projected pixels once after each explicit fit, never on pan.
 let pendingFit=false,fitTimer;
 const cancelFit=()=>{pendingFit=false;clearTimeout(fitTimer)};
 function verifyFit(){
  if(!pendingFit||abort.aborted||!host.clientWidth||!host.clientHeight)return;
  let pixels;
  try{pixels=stops.map(project)}catch{return}
  if(!pixels.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return;
  cancelFit();
  if(pixels.every(p=>p.x>=15&&p.y>=15&&p.x<=host.clientWidth-15&&p.y<=host.clientHeight-33))return;

  position(middle(stops),detail(host,corners));
  hooks.move();
 }
 const afterFit=ms=>{if(pendingFit){clearTimeout(fitTimer);fitTimer=setTimeout(verifyFit,ms)}};
 const fit=()=>{
  pendingFit=true;
  map.fitBounds(bounds,{top:54,right:50,bottom:61,left:50});
  afterFit(700);
 };
 const cancelEvents=['wheel','pointerdown','touchstart','keydown'];
 for(const e of cancelEvents)host.addEventListener(e,cancelFit,true);

 let idle=false,ready=false,glZoom=false,frameCheck;
 function settle(){
  if(abort.aborted||ready||!idle)return;
  clearTimeout(frameCheck);
  if(map.getOptions?.('gl')===false){hooks.fail();return}
  if((glZoom||map.getOptions?.('gl')===true)&&hasGLBuffer(host)){
   ready=true;hooks.ready();
  }else frameCheck=setTimeout(settle,160);
 }
 const moving=()=>{idle=false;hooks.move();afterFit(450)};
 const rest=()=>{idle=true;hooks.move();settle();afterFit(50)};
 const handlers=[['bounds_changed',moving],['center_changed',moving],['drag',moving],
  ['dragend',hooks.move],['zoom_changed',moving],['zoom',()=>{glZoom=true;moving()}],['idle',rest]];
 host.addEventListener('webglcontextlost',hooks.fail,true);
 const listeners=[];
 function destroy(){
  cancelFit(); clearTimeout(frameCheck);
  for(const e of cancelEvents)host.removeEventListener(e,cancelFit,true);
  host.removeEventListener('webglcontextlost',hooks.fail,true);
  if(authFailure===hooks.fail)authFailure=undefined;
  listeners.forEach(t=>sdk.Event.removeListener(t));
  map.destroy();
 }
 try{
  for(const [key,callback] of handlers)listeners.push(sdk.Event.addListener(map,key,callback));
  fit();
 }catch(error){destroy();throw error}
 return {
  project,fit,destroy,
  zoom:delta=>{cancelFit();map.setZoom(map.getZoom()+delta)},
  focus:p=>{cancelFit();map.setCenter(ll(p))},
  resize:()=>{const box=host.parentElement||host;if(box.clientWidth&&box.clientHeight)map.setSize(new sdk.Size(box.clientWidth,box.clientHeight))}
 };
}
