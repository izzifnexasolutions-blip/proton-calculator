// Arcade driving model for the showroom (approximate, not a vehicle-dynamics simulation).
// Kinematic bicycle model: wheelbase 2.75 m, signed speed v (m/s, + forward = glTF +Z), yaw + = turning left.
// PHEV power source: "ev" = motor only; "hibrid" = engine joins above ~60 km/h or on hard throttle (assumed rule, for the sound only).
export const DRIVE = { maxV: 44, accel: 3.6, brake: 8.5, revMax: 5.5, revAccel: 2.2, wheelbase: 2.75, maxSteer: 0.6 };

export function createDrive() {
  return { on: false, v: 0, yaw: 0, steer: 0, thr: 0, brk: 0, gear: 'P', mode: 'hibrid', engine: false, engineForced: false, rev: 0, rpm: 0,
    follow: true, odo: 0, input: { up: false, down: false, left: false, right: false } };
}

export function driveStep(D, dt) {
  const k = D.input, v = D.v;
  D.thr += ((k.up ? 1 : 0) - D.thr) * Math.min(1, dt * 4);
  D.brk += ((k.down ? 1 : 0) - D.brk) * Math.min(1, dt * 8);
  let a = 0, braking = false;
  if (k.up) { if (v > -0.3) { D.gear = 'D'; a += DRIVE.accel * D.thr * Math.max(0.06, 1 - v / DRIVE.maxV); } else { a += DRIVE.brake * D.thr; braking = true; } }
  if (k.down) { if (v > 0.3) { a -= DRIVE.brake * D.brk; braking = true; } else { D.gear = 'R'; if (v > -DRIVE.revMax) a -= DRIVE.revAccel * D.brk; } }
  if (Math.abs(v) > 0.05) a -= v * 0.016 + Math.sign(v) * 0.22 + 0.0005 * v * Math.abs(v);   // drag + rolling resistance
  let nv = v + a * dt;
  if (!k.up && !k.down && v !== 0 && Math.sign(nv) !== Math.sign(v)) nv = 0;            // resistance alone never reverses the car
  if (!k.up && !k.down && Math.abs(nv) < 0.05) nv = 0;
  if (nv === 0 && !k.up && !k.down && D.gear !== 'R') D.gear = D.gear === 'P' ? 'P' : 'D';
  D.v = nv;
  const s = (k.left ? 1 : 0) - (k.right ? 1 : 0);
  D.steer += (s - D.steer) * Math.min(1, dt * (s ? 2.4 : 3.6));
  if (Math.abs(D.steer) < 1e-3) D.steer = 0;
  const ang = D.steer * DRIVE.maxSteer / (1 + Math.abs(nv) * 0.05);
  const dist = nv * dt, dyaw = dist * Math.tan(ang) / DRIVE.wheelbase;
  D.yaw += dyaw; D.odo += Math.abs(dist);
  // power source & engine speed (for the sound and the HUD)
  const sp = Math.abs(nv);
  if (D.mode === 'hibrid') { if (!D.engine && (sp > 16.7 || (D.thr > 0.85 && sp > 3))) D.engine = true; else if (D.engine && sp < 12.5 && D.thr < 0.5 && !D.engineForced) D.engine = false; }
  else if (!D.engineForced) D.engine = false;
  if (D.engineForced) D.engine = true;
  const target = D.engine ? Math.min(5800, 950 + sp * 52 + D.thr * 1300 + D.rev * 4200) : 0;
  D.rpm += (target - D.rpm) * Math.min(1, dt * (target > D.rpm ? 3.5 : 2.2));
  return { dyaw, dist, dx: Math.sin(D.yaw) * dist, dz: Math.cos(D.yaw) * dist, braking, reversing: nv < -0.05 || (D.gear === 'R' && k.down) };
}
