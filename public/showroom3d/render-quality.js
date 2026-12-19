// Adaptive drawing-buffer resolution. No model geometry/material changes.
export function createRenderQuality(renderer, host, changed = () => {}) {
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 820;
  let mode = 'auto', ratio = 0, automatic = mobile ? 1 : 1.4, last = 0, samples = [], fast = 0;
  const limits = () => {
    const pixels = Math.max(1, host.clientWidth * host.clientHeight);
    const cap = Math.min(devicePixelRatio || 1, Math.sqrt((mobile ? 1050000 : 2000000) / pixels), mobile ? 1.25 : 1.6);
    return { cap, floor: Math.min(cap, .65) };
  };
  function resize() {
    const { cap, floor } = limits();
    const desired = mode === 'smooth' ? Math.min(cap, mobile ? .8 : 1) :
      mode === 'sharp' ? Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2, Math.sqrt(3200000 / Math.max(1, host.clientWidth * host.clientHeight))) :
      Math.min(cap, Math.max(floor, automatic));
    const next = Math.max(.3, Math.round(desired * 100) / 100);
    if (Math.abs(next - ratio) < .009) return false;
    ratio = next; renderer.setPixelRatio(ratio); changed(ratio, mode); return true;
  }
  function setMode(next) {
    mode = ['auto','smooth','sharp'].includes(next) ? next : 'auto';
    automatic = mobile ? 1 : 1.4; last = 0; samples = []; fast=0; resize();
  }
  function sample(now, active) {
    if (!active || mode !== 'auto' || document.hidden) { last = 0; samples = []; return; }
    const dt = now - last; last = now;
    if (dt <= 0 || dt > 350) { samples = []; return; }
    samples.push(dt);
    if (samples.length < 18) return;
    const average = samples.reduce((a,b) => a+b,0) / samples.length; samples = [];
    const { cap, floor } = limits();
    if(average>24){automatic=Math.max(floor,Math.min(automatic,cap)-.15);last=0;fast=0;}else if(average<18){fast++;if(fast>=4){automatic=Math.min(cap,automatic+.08);fast=0;}}else fast=0;
    resize();
  }
  return { resize, setMode, sample, get ratio(){ return ratio; }, get mode(){ return mode; } };
}
