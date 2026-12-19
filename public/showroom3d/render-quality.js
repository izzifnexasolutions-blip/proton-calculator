// Adaptive interaction resolution for large car models. Geometry/materials never change.
// A light drawing buffer is selected before the first moving frame; detail returns after orbit settles.
export function createRenderQuality(renderer, host, changed = () => {}, clock = {
  now:()=>performance.now(), set:(f,ms)=>setTimeout(f,ms), clear:id=>clearTimeout(id)
}) {
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 820;
  let mode='auto', ratio=0, motionRatio=mobile?.72:.88, moving=false, lastMotion=0, timer=0;
  let last=0, samples=[], fast=0;
  const HOLD=170;
  function limits() {
    const pixels=Math.max(1,host.clientWidth*host.clientHeight), dpr=devicePixelRatio||1;
    const idle=Math.min(dpr,Math.sqrt((mobile?1050000:2000000)/pixels),mobile?1.25:1.6);
    const motion=Math.min(idle,Math.sqrt((mobile?285000:560000)/pixels),mobile?.84:1.0);
    return {idle,motion,floor:Math.min(motion,.42),pixels,dpr};
  }
  function resize() {
    const {idle,motion,floor,pixels,dpr}=limits();
    const sharp=Math.min(dpr,mobile?1.5:2,Math.sqrt(3200000/pixels));
    let desired=mode==='sharp'?sharp:mode==='smooth'?Math.min(idle,mobile?.78:.95):idle;
    if(moving&&mode!=='sharp')desired=Math.min(desired,motion,Math.max(floor,motionRatio));
    const next=Math.max(.28,Math.round(desired*100)/100);
    if(Math.abs(next-ratio)<.009)return false;
    ratio=next;renderer.setPixelRatio(ratio);changed(ratio,mode,moving);return true;
  }
  function finish(){
    if(timer)clock.clear(timer);timer=0;last=0;samples=[];fast=0;
    if(!moving)return;moving=false;if(!resize())changed(ratio,mode,moving);
  }
  function checkSettled(){
    timer=0;const remaining=HOLD-(clock.now()-lastMotion);
    if(remaining>1){timer=clock.set(checkSettled,remaining);return;}finish();
  }
  function startMotion(now){
    lastMotion=now;
    if(!moving){moving=true;last=0;samples=[];if(!resize())changed(ratio,mode,moving);}
    if(!timer)timer=clock.set(checkSettled,HOLD);
  }
  function setMode(next){
    mode=['auto','smooth','sharp'].includes(next)?next:'auto';
    motionRatio=mobile?.72:.88;last=0;samples=[];fast=0;resize();
  }
  function sample(now,active){
    if(document.hidden){finish();return;}
    if(!active)return; // linger briefly so quick swipes do not resize the GPU buffer repeatedly
    startMotion(now);
    if(mode==='sharp')return;
    const dt=last?now-last:0;last=now;
    if(dt<=0||dt>250){samples=[];return;}
    samples.push(dt);
    if(samples.length<7)return;
    const mean=samples.reduce((a,b)=>a+b,0)/samples.length;samples=[];
    const {motion,floor}=limits();
    if(mean>23){motionRatio=Math.max(floor,Math.min(motionRatio,motion)-(mean>35?.18:.09));fast=0;}
    else if(mean<18){if(++fast>=10){motionRatio=Math.min(motion,motionRatio+.05);fast=0;}}
    else fast=0;
    resize();
  }
  return {resize,setMode,sample,finish,get ratio(){return ratio},get mode(){return mode},get moving(){return moving}};
}
