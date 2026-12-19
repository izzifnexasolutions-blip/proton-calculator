// Educational energy model. Battery values are from the showroom catalog.
// All usable capacity, mass, fuel and efficiency parameters below are simulation assumptions,
// not measured Proton consumption, OEM control logic, or range predictions.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const PACKS={prime:18.4,premium:18.4,premiumplus:29.8,evpremium:60.22,evpremiumplus:68.39};
export const REGEN={low:{decel:.12,kw:15},medium:{decel:.34,kw:30},high:{decel:.68,kw:50}};
export const PROFILES={eco:{accel:.72,response:2.6,maxV:29},normal:{accel:1,response:4,maxV:44},sport:{accel:1.25,response:5.5,maxV:44}};
export function createEnergy(key,kind,startSoc=80,startFuel=20){
  const phev=kind==='phev', nominal=PACKS[key]||18.4, capacity=nominal*.9;
  return {key,phev,nominal,capacity,mass:phev?1950:2050,battery:capacity*clamp(Number(startSoc)||0,0,100)/100,
    fuel:phev?clamp(Number(startFuel)||0,0,50):0, used:0,recovered:0,fuelUsed:0,distance:0,seconds:0,
    kw:0,regenKw:0,fuelRate:0,flow:'READY',soc:clamp(Number(startSoc)||0,0,100),notice:''};
}
// Provide availability for driving physics without introducing any real-world control claim.
export function energyLimits(E,requested){
  const depleted=E.battery<=1e-6, hasFuel=E.phev&&E.fuel>1e-6, reserve=E.soc<=15;
  return {available:!depleted||hasFuel,hasFuel,forceHybrid:hasFuel&&reserve,engineAllowed:hasFuel&&(requested==='hibrid'||reserve),electricAvailable:!depleted};
}
export function stepEnergy(E,frame){
  const dt=clamp(Number(frame.dt)||0,0,.1);
  if(!dt)return E;
  const old=Math.abs(frame.oldV||0),speed=Math.abs(frame.v||0),distance=Math.max(0,Number(frame.distance)||0);
  const mean=(old+speed)/2, kine=.5*E.mass*(speed*speed-old*old)/3600000;
  const resistance=(.012*E.mass*9.81+.5*1.225*.74*mean*mean)*distance/3600000;
  const traction=Math.max(0,kine+resistance);
  const canRegenerate=!!frame.regenerating&&E.battery<E.capacity;
  const regenLimit=(REGEN[frame.regen]||REGEN.medium).kw*dt/3600;
  const recovered=canRegenerate?Math.min(Math.max(0,-kine-resistance)*.65,regenLimit):0;
  const aux=(frame.ac?1.3:.55)*dt/3600;
  const engine=!!frame.engine&&E.phev&&E.fuel>0, reserve=E.soc<=15;
  let motor=engine?(reserve?0:frame.throttle>.75?.35:.18):1;
  if(E.battery<=0&&engine)motor=0;
  const demand=traction*motor/.86+aux*(engine&&reserve?0:1);
  const batteryUsed=Math.min(E.battery,demand);
  E.battery-=batteryUsed;E.used+=batteryUsed;
  // A depleted battery can no longer provide the remaining motor share; the petrol source supplies it if available.
  let fuelNeed=engine?(traction*(1-motor)+Math.max(0,demand-batteryUsed)*.86)/(.32*8.9)+(.55/3600)*dt:0;
  if(engine&&reserve)fuelNeed+=aux/(.32*8.9);
  const fuelUsed=Math.min(E.fuel,fuelNeed); E.fuel-=fuelUsed;E.fuelUsed+=fuelUsed;
  const accepted=Math.min(recovered,E.capacity-E.battery);
  E.battery+=accepted;E.recovered+=accepted;
  E.soc=clamp(E.battery/E.capacity*100,0,100);E.seconds+=dt;E.distance+=distance;
  E.kw=(batteryUsed-accepted)*3600/dt;E.regenKw=accepted*3600/dt;E.fuelRate=fuelUsed*3600/dt;
  E.flow=(accepted>1e-7&&E.kw<0)?'REGEN':(engine?'HIBRID':(speed>.1||frame.throttle>.05?'EV':'READY'));
  E.notice=E.phev&&E.soc<=15&&E.fuel>0?'RESERV SIMULASI · HIBRID AUTO':E.battery<=.000001&&E.fuel<=.000001?'TENAGA HABIS · RESET TRIP':'';
  return E;
}
