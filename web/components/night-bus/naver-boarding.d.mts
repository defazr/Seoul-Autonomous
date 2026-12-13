type Point = {lat:number;lon:number};
export type NativeMap = {
 project:(point: Point)=>{x:number;y:number};
 focus:(point:Point)=>void;
 zoom:(delta:number)=>void;
 fit:()=>void;
 resize:()=>void;
 destroy:()=>void;
};
type Hooks = {ready:()=>void;move:()=>void;fail:()=>void};
export function mountNaver(host:HTMLDivElement,stops:Point[],language:'ko'|'en',style:'light'|'dark', hooks:Hooks, signal: AbortSignal):Promise<NativeMap|undefined>;