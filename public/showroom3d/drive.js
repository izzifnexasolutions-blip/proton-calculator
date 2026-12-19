// Approximate arcade driving demonstration, not a validated vehicle dynamics or powertrain model.
import {PROFILES,REGEN} from './drive-energy.js';
export const DRIVE = { maxV:44, accel:3.6, brake:8.5, revMax:5.5, revAccel:2.2, wheelbase:2.75, maxSteer:.6 };
const blend = (current,target,dt,rate) => current+(target-current)*(1-Math.exp(-dt*rate));
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
export function createDrive() {
  return {on:false,v:0,yaw:0,x:0,z:0,profile:'normal',regen:'medium',speedLimit:44,offRoad:false,powerAvailable:true,engineAllowed:true,forceHybrid:false,hasFuel:true,steer:0,thr:0,brk:0,gear:'P',mode:'hibrid',engine:false,engineForced:false,rev:0,rpm:0,follow:true,odo:0,reverseHold:0,
    input:{up:false,down:false,left:false,right:false}};
}
export function driveStep(D,dt) {
  // Substep physics independent of render refresh rate; keep total distance/yaw for one graphics update.
  dt=clamp(Number.isFinite(dt)?dt:0,0,.1);
  const out={dyaw:0,dist:0,distance:0,dx:0,dz:0,braking:false,reversing:false};
  const profile=PROFILES[D.profile]||PROFILES.normal, regen=REGEN[D.regen]||REGEN.medium;
  const maxV=Math.min(DRIVE.maxV,profile.maxV,D.speedLimit||44,D.offRoad?9:44);
  const count=Math.max(1,Math.ceil(dt*120)), h=dt/count;
  for(let i=0;i<count;i++){
    const k=D.input, v=D.v, gas=D.on&&D.powerAvailable!==false&&k.up&&!k.down, brake=D.on&&k.down;
    D.thr=blend(D.thr,gas?1:0,h,profile.response);D.brk=blend(D.brk,brake?1:0,h,8);
    let a=0,braking=false;
    if(!D.on){D.v=0;D.reverseHold=0;}
    else {
      if(brake){
        if(v>.04){a=-DRIVE.brake*D.brk;D.reverseHold=0;braking=true;}
        else{D.reverseHold=(D.reverseHold||0)+h;
          if(D.reverseHold>=.4||v<-.04){D.gear='R';a=D.powerAvailable!==false?-DRIVE.revAccel*D.brk*Math.max(0,1+v/DRIVE.revMax):0;}
          else braking=true;
        }
      }else{
        D.reverseHold=0;
        if(gas){if(v<-.04){a=DRIVE.brake*D.thr;braking=true;}
          else{D.gear='D';a=DRIVE.accel*profile.accel*D.thr*Math.max(0,1-v/maxV);}
        }
      }
      if(Math.abs(v)>.04){
        a-=v*.016+Math.sign(v)*.22+.0005*v*Math.abs(v);
        if(!gas&&!brake)a-=Math.sign(v)*regen.decel;
        if(D.offRoad||Math.abs(v)>maxV)a-=Math.sign(v)*Math.min(1.5,Math.max(0,Math.abs(v)-maxV)*.45+(D.offRoad?.4:0));
      }
      let nv=clamp(v+a*h,-DRIVE.revMax,DRIVE.maxV);
      if((v>0&&nv<0)||(v<0&&nv>0))nv=0;
      if(!gas&&!brake&&Math.abs(nv)<.05)nv=0;
      if(braking&&Math.abs(nv)<.04)nv=0;
      D.v=nv;
      const target=(k.left?1:0)-(k.right?1:0);
      D.steer=blend(D.steer,target,h,target?3.2:4.5);if(Math.abs(D.steer)<.001)D.steer=0;
      const angle=D.steer*DRIVE.maxSteer/(1+Math.abs(nv)*.05);
      const dist=(v+nv)*.5*h, dyaw=dist*Math.tan(angle)/DRIVE.wheelbase;
      const middle=D.yaw+dyaw*.5; D.yaw+=dyaw; D.odo+=Math.abs(dist);
      const dx=Math.sin(middle)*dist,dz=Math.cos(middle)*dist; D.x+=dx;D.z+=dz;out.dist+=dist;out.distance+=Math.abs(dist);out.dyaw+=dyaw;out.dx+=dx;out.dz+=dz;
      out.braking=braking;out.reversing=nv<-.04||(D.gear==='R'&&brake);
    }
    const sp=Math.abs(D.v);
    if(D.engineAllowed!==false&&(D.mode==='hibrid'||D.forceHybrid)&&D.on){if(!D.engine&&(D.forceHybrid||sp>16.7||(D.thr>.85&&sp>3)))D.engine=true;else if(D.engine&&!D.forceHybrid&&sp<12.5&&D.thr<.5&&!D.engineForced)D.engine=false;}
    else if(!D.engineForced)D.engine=false;
    if(D.engineForced&&D.hasFuel!==false)D.engine=true; if(D.hasFuel===false)D.engine=false;
    const target=D.engine?Math.min(5800,950+sp*52+D.thr*1300+D.rev*4200):0;
    D.rpm=blend(D.rpm,target,h,target>D.rpm?3.5:2.2);
  }
  return out;
}
