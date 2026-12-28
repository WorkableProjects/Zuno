/**
 * The only file that touches Jolt. Everything else sees numbered bodies, joints and grips, so another engine could be
 * swapped in here. Contacts are reported sorted, because Jolt does not promise their order.
 */
import type JoltNS from "jolt-physics/wasm";
import type { Quat, V3 } from "../math";
import { GRAVITY } from "./units";

type J = typeof JoltNS;
export type JoltModule = J;

export type ShapeSpec =
  | { kind: "capsule"; half: number; radius: number; along: "x" | "y" | "z" }
  | { kind: "box"; half: V3; round: number }
  | { kind: "sphere"; radius: number }
  | { kind: "hull"; points: V3[]; round: number };

/** "inner" is the inside of a man: it moves and weighs, but touches nothing. */
export type Layer = "ground" | "body" | "arm" | "ball" | "inner";
const LAYERS: Layer[] = ["ground", "body", "arm", "ball", "inner"];

export interface BodySpec {
  shape: ShapeSpec;
  pos: V3;
  rot?: Quat;
  mass: number;
  /** Diagonal inertia. Left out, it comes from the shape. */
  inertia?: V3;
  layer: Layer;
  /** Bodies with the same owner never touch each other. */
  owner?: number;
  friction: number;
  bounce?: number;
  /** Swept collision, for things fast and small enough to skip through others. */
  fast?: boolean;
}

export interface JointSpec {
  a: number;
  b: number;
  at: V3;
  /** Twist axis on each body, in the starting pose. They differ when the joint's middle is not the starting pose. */
  twistA: V3;
  twistB: V3;
  planeA: V3;
  planeB: V3;
  twist: [number, number];
  swing: [number, number];
  hz: number;
  torque: number;
  /** A knee or an elbow: it bends about this one axis (in the world, in the starting pose), and `twist` is how far. */
  hinge?: V3;
}

export interface Contact {
  a: number;
  b: number;
  /** Closing speed along the contact normal before the solver ran, m/s. */
  speed: number;
  at: V3;
  normal: V3; // points from a to b
}

interface BodyRec {
  body: JoltNS.Body;
  owner: number;
  mass: number;
  inWorld: boolean;
  /** Where it is in the engine's memory, and whether its middle is its centre of mass, so its place can be read there. */
  ptr: number;
  plain: boolean;
}

const maxBodies = 512;

export class World {
  readonly bodies: BodyRec[] = [];
  /** World positions (3), rotations (4), velocities (3) and spins (3) per body, refreshed after every step. */
  state = new Float64Array(maxBodies * 13);
  contacts: Contact[] = [];
  private joints: Array<{ c: JoltNS.SwingTwistConstraint | JoltNS.HingeConstraint; motors: JoltNS.MotorSettings[]; torque: number }> = [];
  private grips = new Map<number, { c: JoltNS.DistanceConstraint; a: number; b: number }>();
  private nextGrip = 1;
  private jolt: JoltNS.JoltInterface;
  private sys: JoltNS.PhysicsSystem;
  private bi: JoltNS.BodyInterface;
  private filter: JoltNS.GroupFilterTable;
  private listener: JoltNS.ContactListenerJS;
  private tv: JoltNS.Vec3;
  private tq: JoltNS.Quat;
  private tr: JoltNS.RVec3;
  private byId = new Map<number, number>();

  constructor(private readonly J: J) {
    const s = new J.JoltSettings();
    s.mMaxBodies = maxBodies;
    s.mMaxBodyPairs = 8192;
    s.mMaxContactConstraints = 4096;
    s.mMaxWorkerThreads = 0;
    const pair = new J.ObjectLayerPairFilterTable(LAYERS.length);
    const on = (a: Layer, b: Layer) => pair.EnableCollision(LAYERS.indexOf(a), LAYERS.indexOf(b));
    on("ground", "body");
    on("ground", "arm");
    on("ground", "ball");
    on("body", "body");
    on("body", "arm");
    on("arm", "arm");
    on("ball", "body");
    on("ball", "arm");
    const bp = new J.BroadPhaseLayerInterfaceTable(LAYERS.length, 2);
    const still = new J.BroadPhaseLayer(0);
    const moving = new J.BroadPhaseLayer(1);
    LAYERS.forEach((l, i) => bp.MapObjectToBroadPhaseLayer(i, l === "ground" ? still : moving));
    J.destroy(still);
    J.destroy(moving);
    s.mObjectLayerPairFilter = pair;
    s.mBroadPhaseLayerInterface = bp;
    s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, LAYERS.length);
    this.jolt = new J.JoltInterface(s);
    J.destroy(s);
    this.sys = this.jolt.GetPhysicsSystem();
    this.bi = this.sys.GetBodyInterfaceNoLock();
    this.tv = new J.Vec3(0, -GRAVITY, 0);
    this.tq = new J.Quat(0, 0, 0, 1);
    this.tr = new J.RVec3(0, 0, 0);
    this.sys.SetGravity(this.tv);
    // The engine's defaults (10 and 2 passes) are meant for 60 steps a second. At 120, fewer hold the joints just as well
    // and save a third of the time.
    const tuning = this.sys.GetPhysicsSettings();
    tuning.mNumVelocitySteps = 4;
    tuning.mNumPositionSteps = 1;
    this.sys.SetPhysicsSettings(tuning);
    // One group per owner; nothing in a group collides with itself.
    this.filter = new J.GroupFilterTable(1);
    this.filter.DisableCollision(0, 0);
    this.filter.AddRef();

    this.listener = new J.ContactListenerJS();
    this.listener.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair;
    this.listener.OnContactAdded = (p1, p2, m) => this.onContact(p1, p2, m);
    this.listener.OnContactPersisted = () => {};
    this.listener.OnContactRemoved = () => {};
    this.sys.SetContactListener(this.listener);
  }

  private onContact(p1: number, p2: number, m: number) {
    const J = this.J;
    let a = this.byId.get(p1) ?? -1;
    let b = this.byId.get(p2) ?? -1;
    if (a < 0 || b < 0) return;
    const man = J.wrapPointer(m, J.ContactManifold);
    const n = man.mWorldSpaceNormal;
    let normal: V3 = [n.GetX(), n.GetY(), n.GetZ()];
    const at = man.GetWorldSpaceContactPointOn1(0);
    const point: V3 = [at.GetX(), at.GetY(), at.GetZ()];
    if (a > b) {
      [a, b] = [b, a];
      normal = [-normal[0], -normal[1], -normal[2]];
    }
    const va = this.pointVel(a, point);
    const vb = this.pointVel(b, point);
    const speed = (va[0] - vb[0]) * normal[0] + (va[1] - vb[1]) * normal[1] + (va[2] - vb[2]) * normal[2];
    this.contacts.push({ a, b, speed: Math.max(0, speed), at: point, normal });
  }

  private shape(spec: ShapeSpec): JoltNS.Shape {
    const J = this.J;
    if (spec.kind === "sphere") return new J.SphereShape(spec.radius);
    if (spec.kind === "box") {
      const h = new J.Vec3(...spec.half);
      const b = new J.BoxShape(h, spec.round);
      J.destroy(h);
      return b;
    }
    if (spec.kind === "hull") {
      const s = new J.ConvexHullShapeSettings();
      for (const p of spec.points) {
        const v = new J.Vec3(...p);
        s.mPoints.push_back(v);
        J.destroy(v);
      }
      s.mMaxConvexRadius = spec.round;
      const r = s.Create();
      if (r.HasError()) throw new Error("ball shape failed");
      return r.Get();
    }
    if (spec.along === "y") return new J.CapsuleShape(spec.half, spec.radius);
    const s = Math.SQRT1_2;
    const p = new J.Vec3(0, 0, 0);
    const q = spec.along === "x" ? new J.Quat(0, 0, s, s) : new J.Quat(s, 0, 0, s);
    const set = new J.RotatedTranslatedShapeSettings(p, q, new J.CapsuleShapeSettings(spec.half, spec.radius));
    const r = set.Create();
    if (r.HasError()) throw new Error("limb shape failed");
    J.destroy(p);
    J.destroy(q);
    return r.Get();
  }

  add(spec: BodySpec): number {
    const J = this.J;
    const p = new J.RVec3(...spec.pos);
    const q = new J.Quat(...(spec.rot ?? ([0, 0, 0, 1] as Quat)));
    const fixed = spec.layer === "ground";
    const c = new J.BodyCreationSettings(this.shape(spec.shape), p, q, fixed ? J.EMotionType_Static : J.EMotionType_Dynamic, LAYERS.indexOf(spec.layer));
    c.mFriction = spec.friction;
    c.mRestitution = spec.bounce ?? 0;
    if (!fixed) {
      c.mAllowSleeping = false;
      c.mLinearDamping = 0;
      c.mAngularDamping = spec.layer === "ball" ? 0 : 0.2;
      c.mMaxLinearVelocity = spec.layer === "ball" ? 500 : 16;
      c.mMaxAngularVelocity = spec.layer === "ball" ? 90 : 30;
      c.mApplyGyroscopicForce = false; // the ball does its own
      if (spec.fast) c.mMotionQuality = J.EMotionQuality_LinearCast;
      c.mOverrideMassProperties = spec.inertia ? J.EOverrideMassProperties_MassAndInertiaProvided : J.EOverrideMassProperties_CalculateInertia;
      c.mMassPropertiesOverride.mMass = spec.mass;
      if (spec.inertia) {
        const d = new J.Vec3(...spec.inertia);
        const m = J.Mat44.prototype.sIdentity();
        m.SetDiagonal3(d);
        c.mMassPropertiesOverride.mInertia = m;
        J.destroy(d);
      }
      if (spec.owner !== undefined) {
        c.mCollisionGroup.SetGroupFilter(this.filter);
        c.mCollisionGroup.SetGroupID(spec.owner);
        c.mCollisionGroup.SetSubGroupID(0);
      }
    }
    const body = this.bi.CreateBody(c);
    this.bi.AddBody(body.GetID(), J.EActivation_Activate);
    J.destroy(p);
    J.destroy(q);
    J.destroy(c);
    const i = this.bodies.length;
    if (i >= maxBodies) throw new Error("too many bodies");
    this.bodies.push({ body, owner: spec.owner ?? -1, mass: spec.mass, inWorld: true, ptr: J.getPointer(body) >> 2, plain: !fixed && spec.shape.kind !== "hull" });
    this.byId.set(J.getPointer(body), i);
    this.read(i);
    return i;
  }

  joint(s: JointSpec): number {
    const J = this.J;
    if (s.hinge) return this.hinge(s, s.hinge);
    const c = new J.SwingTwistConstraintSettings();
    const set = (k: "mTwistAxis1" | "mTwistAxis2" | "mPlaneAxis1" | "mPlaneAxis2", v: V3) => {
      const t = new J.Vec3(...v);
      c[k] = t;
      J.destroy(t);
    };
    const p = new J.RVec3(...s.at);
    c.mPosition1 = p;
    c.mPosition2 = p;
    J.destroy(p);
    set("mTwistAxis1", s.twistA);
    set("mTwistAxis2", s.twistB);
    set("mPlaneAxis1", s.planeA);
    set("mPlaneAxis2", s.planeB);
    c.mTwistMinAngle = s.twist[0];
    c.mTwistMaxAngle = s.twist[1];
    c.mPlaneHalfConeAngle = s.swing[0];
    c.mNormalHalfConeAngle = s.swing[1];
    for (const m of [c.mSwingMotorSettings, c.mTwistMotorSettings]) {
      m.mSpringSettings.mMode = J.ESpringMode_FrequencyAndDamping;
      m.mSpringSettings.mFrequency = s.hz;
      m.mSpringSettings.mDamping = 1;
      m.mMinTorqueLimit = -s.torque;
      m.mMaxTorqueLimit = s.torque;
    }
    const con = J.castObject(c.Create(this.bodies[s.a].body, this.bodies[s.b].body), J.SwingTwistConstraint);
    this.sys.AddConstraint(con);
    con.SetSwingMotorState(J.EMotorState_Position);
    con.SetTwistMotorState(J.EMotorState_Position);
    J.destroy(c);
    this.joints.push({ c: con, motors: [con.GetSwingMotorSettings(), con.GetTwistMotorSettings()], torque: s.torque });
    return this.joints.length - 1;
  }
  /** One axis, soft over the last few degrees at either end. */
  private hinge(s: JointSpec, axis: V3): number {
    const J = this.J, c = new J.HingeConstraintSettings();
    const set = (k: "mHingeAxis1" | "mHingeAxis2" | "mNormalAxis1" | "mNormalAxis2", v: V3) => { const t = new J.Vec3(...v); c[k] = t; J.destroy(t); };
    const p = new J.RVec3(...s.at);
    c.mPoint1 = p;
    c.mPoint2 = p;
    J.destroy(p);
    set("mHingeAxis1", axis);
    set("mHingeAxis2", axis);
    set("mNormalAxis1", s.planeA);
    set("mNormalAxis2", s.planeB);
    c.mLimitsMin = s.twist[0];
    c.mLimitsMax = s.twist[1];
    c.mLimitsSpringSettings.mFrequency = 20;
    c.mLimitsSpringSettings.mDamping = 1;
    const m = c.mMotorSettings;
    m.mSpringSettings.mMode = J.ESpringMode_FrequencyAndDamping;
    m.mSpringSettings.mFrequency = s.hz;
    m.mSpringSettings.mDamping = 1;
    m.mMinTorqueLimit = -s.torque;
    m.mMaxTorqueLimit = s.torque;
    const con = J.castObject(c.Create(this.bodies[s.a].body, this.bodies[s.b].body), J.HingeConstraint);
    this.sys.AddConstraint(con);
    con.SetMotorState(J.EMotorState_Position);
    J.destroy(c);
    this.joints.push({ c: con, motors: [con.GetMotorSettings()], torque: s.torque });
    return this.joints.length - 1;
  }

  /** Aim a joint: the rotation of its second body as seen from its first. */
  aim(joint: number, q: Quat) {
    this.tq.Set(q[0], q[1], q[2], q[3]);
    this.joints[joint].c.SetTargetOrientationBS(this.tq);
  }

  /** Scale a joint's muscle strength. 0 is limp. */
  tone(joint: number, k: number) {
    const { motors, torque } = this.joints[joint];
    for (const m of motors) {
      m.mMinTorqueLimit = -torque * k;
      m.mMaxTorqueLimit = torque * k;
    }
  }

  /** Tie a point on one body to a point on another, like a hand holding cloth. */
  grip(a: number, b: number, pa: V3, pb: V3, slack: number): number {
    const J = this.J;
    const s = new J.DistanceConstraintSettings();
    const p1 = new J.RVec3(...pa);
    const p2 = new J.RVec3(...pb);
    s.mPoint1 = p1;
    s.mPoint2 = p2;
    s.mMinDistance = 0;
    s.mMaxDistance = slack;
    s.mLimitsSpringSettings.mFrequency = 8;
    s.mLimitsSpringSettings.mDamping = 0.8;
    const c = J.castObject(s.Create(this.bodies[a].body, this.bodies[b].body), J.DistanceConstraint);
    this.sys.AddConstraint(c);
    J.destroy(s);
    J.destroy(p1);
    J.destroy(p2);
    const id = this.nextGrip++;
    this.grips.set(id, { c, a, b });
    return id;
  }
  /** Force the grip carried in the last step, newtons. */
  gripForce(id: number, dt: number): number {
    const g = this.grips.get(id);
    return g ? Math.abs(g.c.GetTotalLambdaPosition()) / dt : 0;
  }
  release(id: number) {
    const g = this.grips.get(id);
    if (!g) return;
    this.sys.RemoveConstraint(g.c);
    this.grips.delete(id);
  }

  force(i: number, f: V3) {
    this.tv.Set(f[0], f[1], f[2]);
    this.bodies[i].body.AddForce(this.tv);
  }
  torque(i: number, t: V3) {
    this.tv.Set(t[0], t[1], t[2]);
    this.bodies[i].body.AddTorque(this.tv);
  }
  turnAt(i: number, spin: V3) {
    this.tv.Set(spin[0], spin[1], spin[2]);
    this.bodies[i].body.SetAngularVelocity(this.tv);
    this.read(i);
  }
  friction(i: number, f: number) {
    this.bodies[i].body.SetFriction(f);
  }
  place(i: number, pos: V3, rot: Quat, vel: V3 = [0, 0, 0], spin: V3 = [0, 0, 0]) {
    const { body } = this.bodies[i];
    this.tr.Set(pos[0], pos[1], pos[2]);
    this.tq.Set(rot[0], rot[1], rot[2], rot[3]);
    this.bi.SetPositionAndRotation(body.GetID(), this.tr, this.tq, this.J.EActivation_Activate);
    this.tv.Set(vel[0], vel[1], vel[2]);
    body.SetLinearVelocity(this.tv);
    this.tv.Set(spin[0], spin[1], spin[2]);
    body.SetAngularVelocity(this.tv);
    this.read(i);
  }
  /** Let a body pass through everything, and only say what it touches. */
  ghost(i: number, on: boolean) { this.bodies[i].body.SetIsSensor(on); }
  /** Let a body pass through one player for a while (the ball leaving a hand), or through nobody (-1). */
  ignore(i: number, owner: number) {
    const g = this.bodies[i].body.GetCollisionGroup();
    g.SetGroupFilter(this.filter);
    g.SetGroupID(owner < 0 ? 4000 : owner);
    g.SetSubGroupID(0);
  }
  /** Take a body out of the simulation, or put it back. A held ball is out: the solver has nothing to separate. */
  present(i: number, on: boolean) {
    const r = this.bodies[i];
    if (r.inWorld === on) return;
    r.inWorld = on;
    if (on) this.bi.AddBody(r.body.GetID(), this.J.EActivation_Activate);
    else this.bi.RemoveBody(r.body.GetID());
  }

  step(dt: number) {
    this.contacts = [];
    this.jolt.Step(dt, 1);
    this.contacts.sort((x, y) => x.a - y.a || x.b - y.b || x.at[0] - y.at[0] || x.at[1] - y.at[1] || x.at[2] - y.at[2]);
    this.readAll();
  }

  /**
   * Where a body keeps its place, turn and speeds, in the engine's own memory. Asking for each number costs more than the
   * arithmetic done with it, so they are read straight from there. Found by looking for a body with known numbers; an engine that
   * keeps them elsewhere is simply asked, one at a time.
   */
  private spots: { pos: number; rot: number; motion: number; vel: number; spin: number } | null = null;
  private look() {
    const J = this.J, body = this.bodies.find((b) => b.mass > 0)?.body;
    if (!body) return;
    const id = body.GetID(), was = { p: body.GetPosition(), q: body.GetRotation(), v: body.GetLinearVelocity(), w: body.GetAngularVelocity() };
    const keep = [was.p.GetX(), was.p.GetY(), was.p.GetZ(), was.q.GetX(), was.q.GetY(), was.q.GetZ(), was.q.GetW(), was.v.GetX(), was.v.GetY(), was.v.GetZ(), was.w.GetX(), was.w.GetY(), was.w.GetZ()];
    const put = (n: number[]) => {
      this.tr.Set(n[0], n[1], n[2]);
      this.tq.Set(n[3], n[4], n[5], n[6]);
      this.bi.SetPositionAndRotation(id, this.tr, this.tq, J.EActivation_Activate);
      this.tv.Set(n[7], n[8], n[9]);
      body.SetLinearVelocity(this.tv);
      this.tv.Set(n[10], n[11], n[12]);
      body.SetAngularVelocity(this.tv);
    };
    put([1.5, 2.25, 3.125, 0.5, -0.5, 0.5, -0.5, 4.5, 5.25, 6.125, 7.5, 8.25, 9.125]);
    const f = J.HEAPF32, u = J.HEAPU32 as Uint32Array | undefined, at = J.getPointer(body) >> 2;
    const find = (base: number, span: number, ...n: number[]) => { for (let i = 0; i < span; i++) if (n.every((x, k) => f[base + i + k] === x)) return i; return -1; };
    const pos = find(at, 60, 1.5, 2.25, 3.125), rot = find(at, 60, 0.5, -0.5, 0.5, -0.5), words = u ?? new Uint32Array(f.buffer);
    for (let i = 0; i < 60 && pos >= 0 && rot >= 0; i++) {
      const m = words[at + i] >> 2;
      if (m < 256 || m + 40 > f.length) continue;
      const vel = find(m, 24, 4.5, 5.25, 6.125), spin = find(m, 24, 7.5, 8.25, 9.125);
      if (vel >= 0 && spin >= 0) { this.spots = { pos, rot, motion: i, vel, spin }; break; }
    }
    put(keep);
  }
  private looked = false;
  private readAll() {
    if (!this.looked) { this.looked = true; this.look(); }
    const n = this.bodies.length, at = this.spots, s = this.state;
    if (!at) { for (let i = 0; i < n; i++) if (this.bodies[i].inWorld) this.read(i); return; }
    const f = this.J.HEAPF32, words = new Uint32Array(f.buffer);
    for (let i = 0; i < n; i++) {
      const b = this.bodies[i];
      if (!b.inWorld) continue;
      if (!b.plain) { this.read(i); continue; }
      const p = b.ptr, m = words[p + at.motion] >> 2;
      let o = i * 13;
      s[o++] = f[p + at.pos]; s[o++] = f[p + at.pos + 1]; s[o++] = f[p + at.pos + 2];
      s[o++] = f[p + at.rot]; s[o++] = f[p + at.rot + 1]; s[o++] = f[p + at.rot + 2]; s[o++] = f[p + at.rot + 3];
      s[o++] = f[m + at.vel]; s[o++] = f[m + at.vel + 1]; s[o++] = f[m + at.vel + 2];
      s[o++] = f[m + at.spin]; s[o++] = f[m + at.spin + 1]; s[o] = f[m + at.spin + 2];
    }
  }

  private read(i: number) {
    const b = this.bodies[i].body;
    const s = this.state;
    const o = i * 13;
    const p = b.GetPosition();
    s[o] = p.GetX(); s[o + 1] = p.GetY(); s[o + 2] = p.GetZ();
    const q = b.GetRotation();
    s[o + 3] = q.GetX(); s[o + 4] = q.GetY(); s[o + 5] = q.GetZ(); s[o + 6] = q.GetW();
    if (b.IsStatic()) return;
    const v = b.GetLinearVelocity();
    s[o + 7] = v.GetX(); s[o + 8] = v.GetY(); s[o + 9] = v.GetZ();
    const w = b.GetAngularVelocity();
    s[o + 10] = w.GetX(); s[o + 11] = w.GetY(); s[o + 12] = w.GetZ();
  }
  pos(i: number): V3 { const s = this.state, o = i * 13; return [s[o], s[o + 1], s[o + 2]]; }
  rot(i: number): Quat { const s = this.state, o = i * 13; return [s[o + 3], s[o + 4], s[o + 5], s[o + 6]]; }
  vel(i: number): V3 { const s = this.state, o = i * 13; return [s[o + 7], s[o + 8], s[o + 9]]; }
  spin(i: number): V3 { const s = this.state, o = i * 13; return [s[o + 10], s[o + 11], s[o + 12]]; }
  pointVel(i: number, at: V3): V3 {
    const s = this.state, o = i * 13;
    const rx = at[0] - s[o], ry = at[1] - s[o + 1], rz = at[2] - s[o + 2];
    const wx = s[o + 10], wy = s[o + 11], wz = s[o + 12];
    return [s[o + 7] + wy * rz - wz * ry, s[o + 8] + wz * rx - wx * rz, s[o + 9] + wx * ry - wy * rx];
  }
  owner(i: number): number { return this.bodies[i].owner; }

  /** Free everything Jolt holds. The world must not be used afterwards. */
  destroy() {
    const J = this.J;
    for (const id of [...this.grips.keys()]) this.release(id);
    for (const j of this.joints) this.sys.RemoveConstraint(j.c);
    for (const r of this.bodies) {
      const id = r.body.GetID();
      if (r.inWorld) this.bi.RemoveBody(id);
      this.bi.DestroyBody(id);
    }
    this.filter.Release();
    for (const o of [this.tv, this.tq, this.tr]) J.destroy(o);
    J.destroy(this.jolt);
    J.destroy(this.listener);
    this.joints = [];
    this.bodies.length = 0;
  }
}
