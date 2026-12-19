// Lightweight, original virtual roads. Periodic scenery is drawn with instanced meshes.
// No map data, traffic AI, collision model or external visual assets.
import * as THREE from 'three';
const mod=(n,p)=>((n%p)+p)%p;
const wrap=(n,p)=>mod(n+p/2,p)-p/2;
export const ROADS={pad:{name:'Kawasan latihan',limit:44},city:{name:'Bandar',limit:70/3.6},highway:{name:'Lebuhraya',limit:44}};
const CITY=80, HIGH=100, CITY_CENTER=-1.75, HIGH_CENTER=-5.75;
export function roadInfo(kind,x,z){
  if(kind==='city'){
    const dx=wrap(x-CITY_CENTER,CITY),dz=wrap(z,CITY);
    return {onRoad:Math.abs(dx)<=4.1||Math.abs(dz)<=4.1,displayLimit:60};
  }
  if(kind==='highway')return {onRoad:Math.abs(x-HIGH_CENTER)<=8.8,displayLimit:110};
  return {onRoad:true,displayLimit:0};
}
function tileTexture(kind){
  const size=1024,period=kind==='city'?CITY:HIGH, width=kind==='city'?period:180;
  const c=document.createElement('canvas');c.width=c.height=size; const ctx=c.getContext('2d');
  ctx.translate(size/2,size/2);ctx.scale(size/width,size/period);
  ctx.fillStyle='#657849';ctx.fillRect(-width/2,-period/2,width,period);
  // Slight procedural variation; canvas stays at 1K and is shared across all repeated tiles.
  let seed=11;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<5000;i++){ctx.fillStyle=i%2?'rgba(255,255,190,.025)':'rgba(15,24,14,.04)';ctx.fillRect(rnd()*width-width/2,rnd()*period-period/2,.4,.25);}
  const road=(half,horizontal=false)=>{
    ctx.save();if(horizontal)ctx.rotate(Math.PI/2);
    ctx.fillStyle='#94958c';ctx.fillRect(-half-1,-period/2,2*half+2,period);
    ctx.fillStyle='#34383d';ctx.fillRect(-half,-period/2,2*half,period);
    ctx.restore();
  };
  if(kind==='city'){
    road(4.1);road(4.1,true);
    ctx.strokeStyle='#f5f4e9';ctx.lineWidth=.14;
    for(const sign of [-1,1]){
      ctx.beginPath();ctx.moveTo(sign*3.65,-period/2);ctx.lineTo(sign*3.65,-5);ctx.moveTo(sign*3.65,5);ctx.lineTo(sign*3.65,period/2);ctx.stroke();
      ctx.beginPath();ctx.moveTo(-period/2,sign*3.65);ctx.lineTo(-5,sign*3.65);ctx.moveTo(5,sign*3.65);ctx.lineTo(period/2,sign*3.65);ctx.stroke();
      for(let p=8;p<period/2;p+=7){ctx.fillStyle='#eceee3';ctx.fillRect(-.08,sign*p-1.5,.16,3);ctx.fillRect(sign*p-1.5,-.08,3,.16);}
      // Stop line and pedestrian crossings near each entrance.
      ctx.fillStyle='#f3f2e9';ctx.fillRect(-3.5,sign*7-.12,3.4,.24);ctx.fillRect(sign*7-.12,0,.24,3.5);
      for(let q=-3.3;q<3.2;q+=.85){ctx.fillRect(q,sign*5.5-.4,.43,.8);ctx.fillRect(sign*5.5-.4,q,.8,.43);}
    }
  }else{
    ctx.fillStyle='#a5a798';ctx.fillRect(-9.5,-period/2,19,period);
    ctx.fillStyle='#34383d';ctx.fillRect(-8.8,-period/2,17.6,period);
    ctx.fillStyle='#68784c';ctx.fillRect(-.65,-period/2,1.3,period);
    for(const x of [-8.4,-.9,.9,8.4]){ctx.fillStyle='#f0ebd7';ctx.fillRect(x-.08,-period/2,.16,period);}
    for(let z=-period/2;z<period/2;z+=10)for(const x of [-4.15,4.15]){ctx.fillStyle='#f0ebd7';ctx.fillRect(x-.08,z,.16,4);}
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function buildingTexture(){
  const c=document.createElement('canvas');c.width=128;c.height=256;const g=c.getContext('2d');g.fillStyle='#d7d9d5';g.fillRect(0,0,128,256);
  for(let y=8;y<246;y+=24)for(let x=8;x<122;x+=25){g.fillStyle='#7f9ba9';g.fillRect(x,y,15,15);g.fillStyle='#b9cbd1';g.fillRect(x,y,5,15);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function instances(group,geometry,material,items){
  const mesh=new THREE.InstancedMesh(geometry,material,items.length), o=new THREE.Object3D();
  for(const [i,p] of items.entries()){
    o.position.set(p.x,p.y,p.z);o.rotation.set(0,p.yaw||0,0);o.scale.set(p.sx||1,p.sy||1,p.sz||1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);
    if(p.color!==undefined)mesh.setColorAt(i,new THREE.Color(p.color));
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);return mesh;
}
export function createRoadScenes(outdoor){
  const scenes=new Map();let current='pad';let pos={x:0,z:0};
  function make(kind){
    const city=kind==='city',period=city?CITY:HIGH,center=city?CITY_CENTER:HIGH_CENTER;
    const group=new THREE.Group();group.visible=false;outdoor.add(group);
    const roadGeo=new THREE.PlaneGeometry(city?period:180,period);roadGeo.rotateX(-Math.PI/2);
    const tiles=[],buildings=[],roofs=[],trunks=[],foliage=[],poles=[],lamps=[],rails=[],posts=[];
    const xs=city?[-3,-2,-1,0,1,2,3]:[0];
    for(const ix of xs)for(let iz=-4;iz<=4;iz++){
      const x=ix*period+center,z=iz*period;
      tiles.push({x,y:-.001,z});
      if(city){
        for(const a of [-1,1])for(const b of [-1,1]){
          const bx=x+a*21,bz=z+b*20,h=(a===b?16:10)+(a===1?3:0);
          buildings.push({x:bx,y:h/2,z:bz,sx:17,sy:h,sz:15,color:a===b?0xc7cacc:0xe3d9c4});
          roofs.push({x:bx,y:h+.28,z:bz,sx:17.5,sy:.56,sz:15.5,color:0x555d64});
          trunks.push({x:x+a*8,y:1.5,z:z+b*14,sx:.3,sy:3,sz:.3});
          foliage.push({x:x+a*8,y:4,z:z+b*14,sx:3.3,sy:3.8,sz:3.3,color:0x597d43});
          poles.push({x:x+a*5.8,y:3.2,z:z+b*9,sx:.12,sy:6.4,sz:.12});
          lamps.push({x:x+a*5.8,y:6.5,z:z+b*9,sx:.8,sy:.18,sz:.3});
        }
      }else{
        for(const sign of [-1,1]){
          for(const d of [-30,0,30]){
            trunks.push({x:x+sign*(17+(d===0?7:0)),y:1.6,z:z+d,sx:.42,sy:3.2,sz:.42});
            foliage.push({x:x+sign*(17+(d===0?7:0)),y:5,z:z+d,sx:4,sy:6.5,sz:4,color:0x527343});
          }
          rails.push({x:x+sign*10,y:.7,z,sx:.22,sy:.22,sz:period});
          for(let n=-40;n<45;n+=10)posts.push({x:x+sign*10,y:.43,z:z+n,sx:.13,sy:.86,sz:.13});
          poles.push({x:x+sign*11.7,y:4,z,sx:.14,sy:8,sz:.14});
          lamps.push({x:x+sign*11.3,y:8,z,sx:.9,sy:.17,sz:.42});
        }
      }
    }
    const terrain=new THREE.Mesh(new THREE.PlaneGeometry(2000,2000),new THREE.MeshStandardMaterial({color:0x657849,roughness:1}));
    terrain.rotation.x=-Math.PI/2;terrain.position.y=-.007;group.add(terrain);
    // Separate shifting tile group keeps distant ground under the car even far off-road.
    const shifted=new THREE.Group();group.add(shifted);
    instances(shifted,roadGeo,new THREE.MeshStandardMaterial({map:tileTexture(kind),roughness:.95}),tiles);
    const mat=(color=0xffffff)=>new THREE.MeshStandardMaterial({color,roughness:.9});
    const box=()=>new THREE.BoxGeometry(1,1,1);
    if(buildings.length){instances(shifted,box(),new THREE.MeshStandardMaterial({map:buildingTexture(),roughness:.9}),buildings);instances(shifted,box(),mat(),roofs);}
    const cyl=new THREE.CylinderGeometry(.5,.5,1,6);instances(shifted,cyl,mat(0x6c5940),trunks);
    instances(shifted,new THREE.IcosahedronGeometry(.5,0),mat(),foliage);
    instances(shifted,box(),mat(0x737c83),poles);
    const lampMat=new THREE.MeshStandardMaterial({color:0xe9eef4,emissive:0xffebad,emissiveIntensity:0});
    instances(shifted,box(),lampMat,lamps);
    if(rails.length){instances(shifted,box(),mat(0xc0c6ca),rails);instances(shifted,box(),mat(0x858e95),posts);}
    return {group,shifted,period,city,lampMat};
  }
  function position(x,z){pos={x,z};const s=scenes.get(current);if(!s)return;
    // Forward movement is +Z in the driving engine. Shifting the surroundings by -distance keeps the car at origin.
    s.shifted.position.set(s.city?-wrap(x,s.period):-x,0,-wrap(z,s.period));
  }
  function set(kind){current=ROADS[kind]?kind:'pad';
    if(current!=='pad'&&!scenes.has(current))scenes.set(current,make(current));
    for(const [key,s] of scenes)s.group.visible=key===current;
    position(pos.x,pos.z);return current;
  }
  function setNight(night){for(const s of scenes.values())s.lampMat.emissiveIntensity=night?2.5:0;}
  return {set,position,setNight, get current(){return current;}};
}
