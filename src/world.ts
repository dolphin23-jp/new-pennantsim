import { uniformId } from './data/clubs';
import * as T from 'three';
import { Athlete, pitchRelease } from './players3d';
import { Stadium } from './stadium3d';
import { current, type Season, type Team } from './engine';
import { stations, positions, bases, type XZ } from './live';
import type { Frame } from './field';

import {
  delivery,
  contactPoint,
  plateX,
  plateY,
  plateDY,
  type Moment,
  type Position,
  type Shot,
} from './broadcast';
import { broadcastCamera, pitchingCamera } from './cameras';
const pi = Math.PI;
const moundScale = 1.26;
const origin = {
  x: pitchRelease[0] * moundScale,
  y: 0.25 + pitchRelease[1] * moundScale,
  z: stations[0].z + pitchRelease[2] * moundScale,
};
function shadowMap() {
  const can = document.createElement('canvas');
  can.width = 128;
  can.height = 64;
  const c = can.getContext('2d')!;
  c.scale(1, 0.5);
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 63);
  g.addColorStop(0, '#21182a94');
  g.addColorStop(0.46, '#271d3263');
  g.addColorStop(1, '#21182a00');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new T.MeshBasicMaterial({
    map: new T.CanvasTexture(can),
    transparent: true,
    depthWrite: false,
  });
}
function baseball() {
  const group = new T.Group();
  const leather = new T.Mesh(
    new T.SphereGeometry(1, 28, 22),
    new T.MeshStandardMaterial({ color: 0xfffcf1 }),
  );
  group.add(leather);
  const red = new T.MeshBasicMaterial({ color: 0xd0393c });
  const points = [];
  for (let i = 0; i < 100; i++) {
    const u = (i * 2 * pi) / 100;
    points.push(new T.Vector3(Math.cos(u), Math.sin(u), 1.35 * Math.sin(2 * u)).normalize());
  }
  group.add(
    new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 96, 0.033, 4, true), red),
  );
  return group;
}
export type Tour = { subject: 'stadium' | 'batter' | 'pitcher'; angle: number; zoom: number };
export class World {
  private pitchCam = new T.PerspectiveCamera(10, 1, 0.12, 430);
  pitching = false;
  private tourCam = new T.PerspectiveCamera(43, 1, 0.1, 460);
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private batCam = new T.PerspectiveCamera(41, 1, 0.12, 430);
  private director = new T.PerspectiveCamera(40, 1, 0.08, 490);
  private active: T.Camera = this.batCam;
  private playCam = new T.OrthographicCamera(-30, 30, 32, -32, 1, 400);
  private stadium = new Stadium();
  private ball = baseball();
  private sun = new T.DirectionalLight(0xfff6e2, 2.15);
  private daylight = new T.Color(0x2999ed);
  private sky = new T.TextureLoader().load('./sky.png');
  private actors = new Map<string, { model: Athlete; shade: T.Mesh; contacts: T.Mesh[] }>();
  private used = new Set<string>();
  private shade = shadowMap();
  private pad = new T.PlaneGeometry(1, 1);
  private size = 0;
  private software: boolean;
  private cache?: T.WebGLRenderTarget;
  private cacheKey = '';
  private athletes = new T.Group();
  private contact = new T.Vector3();
  private lastTime = -1;
  constructor(gl: WebGL2RenderingContext) {
    const canvas = gl.canvas as HTMLCanvasElement;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.software =
      !!info &&
      /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    this.renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
    this.renderer.shadowMap.enabled = !this.software;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.sky.colorSpace = T.SRGBColorSpace;
    this.sun.position.set(-22, 39, 13);
    const rim = new T.DirectionalLight(0xdaf1ff, 0.92);
    rim.position.set(18, 12, -32);
    this.scene.add(rim);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    Object.assign(this.sun.shadow.camera, {
      left: -10,
      right: 10,
      top: 19,
      bottom: -19,
      near: 1,
      far: 85,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.normalBias = 0.012;
    this.sun.shadow.bias = -0.00022;
    this.scene.add(
      this.stadium,
      this.athletes,
      this.ball,
      this.sun,
      new T.HemisphereLight(0xf4f8ff, 0xffe6e2, 1.73),
    );
    this.scene.fog = new T.FogExp2(0x9cd4fa, 0.002);
    // A concrete plaza surrounds the upper deck in the long-shot camera.
    const plaza = new T.Mesh(
      new T.PlaneGeometry(850, 850),
      new T.MeshBasicMaterial({ color: 0x48617a }),
    );
    plaza.rotation.x = -pi / 2;
    plaza.position.set(0, -1, -45);
    this.stadium.add(plaza);
    if (this.software) {
      this.cache = new T.WebGLRenderTarget(1, 1, { samples: 2 });
      this.cache.texture.colorSpace = T.SRGBColorSpace;
    }
  }
  private actor(
    team: Team,
    jersey: number,
    role: ConstructorParameters<typeof Athlete>[2],
    pos: XZ,
    angle: number,
    time: number,
    action: Parameters<Athlete['pose']>[1],
    k = 0,
    scale = 1,
    y = 0,
    height?: number,
    aimX?: number,
    frame?: Frame,
  ) {
    const club = uniformId(team);
    const player =
      team.batters.find((p) => p.number === jersey) ??
      team.pitchers.find((p) => p.number === jersey);
    const key = club + '-' + jersey + '-' + role + '-' + player?.name;
    this.used.add(key);
    let pair = this.actors.get(key);
    if (!pair) {
      const model = new Athlete(club, player ?? jersey, role);
      model.traverse((p) => {
        if ((p as T.Mesh).isMesh) {
          p.castShadow = true;
          p.frustumCulled = false;
        }
      });
      const shade = new T.Mesh(this.pad, this.shade);
      shade.rotation.x = -pi / 2;
      const contacts =
        role === 'pitcher' || role === 'batter' || role === 'catcher'
          ? model.shoes.map(() => {
              const spot = new T.Mesh(this.pad, this.shade);
              model.add(spot);
              return spot;
            })
          : [];
      pair = { model, shade, contacts };
      this.actors.set(key, pair);
      this.athletes.add(model, shade);
    }
    const { model, shade } = pair;
    model.visible = shade.visible = true;
    model.position.set(pos.x, y, pos.z);
    model.rotation.y = angle;
    model.scale.setScalar(scale);
    model.pose(time, action, k, height, aimX, role === 'pitcher' ? scale : 0, frame);
    for (let i = 0; i < pair.contacts.length; i++) {
      const spot = pair.contacts[i],
        shoe = model.shoes[i];
      const { x, z } = shoe.position;
      const radius = Math.hypot(x, z) * scale;
      const slope = role === 'pitcher' && radius > 0.88;
      const ground = slope ? (-(radius - 0.88) * (0.25 / 1.9)) / scale : 0;
      const opacity = Math.max(0, 1 - Math.max(0, shoe.position.y - ground - 0.092) * 3.2);
      spot.visible = opacity > 0.05;
      spot.position.set(x, 0.012 + ground, z);
      spot.rotation.set(-pi / 2 + (slope ? 0.13 : 0), 0, shoe.rotation.y, 'XYZ');
      spot.scale.set(0.34 * opacity, 0.63 * opacity, 1);
    }
    shade.scale.set(1.45 * scale, 0.88 * scale, 1);
    shade.position.set(pos.x, y + 0.022, pos.z);
    return model;
  }
  private setBall(x: number, y: number, z: number, radius: number, t: number) {
    this.ball.visible = true;
    this.ball.position.set(x, y, z);
    this.ball.scale.setScalar(radius);
    this.ball.rotation.set(0.5, t * 21, t * 13);
    this.contact.set(x, y, z);
  }
  draw(
    s: Season,
    f: Frame,
    time: number,
    w: number,
    h: number,
    live: Moment | undefined,
    height: number,
    focus: XZ,
    tour?: Tour,
    shot?: Shot,
    fromMound = false,
  ) {
    const a = w / h;
    const pitching = fromMound && !live && !shot;
    const idle = !live && !shot && !f.wind && !f.swing && f.hit < 0 && this.pitching === pitching;
    this.pitching = pitching;
    if (
      idle &&
      !tour &&
      this.lastTime >= 0 &&
      time - this.lastTime < 0.038 &&
      this.size === w * 10000 + h
    )
      return;
    this.lastTime = shot || tour ? -1 : time;
    if (this.size !== w * 10000 + h) {
      this.size = w * 10000 + h;
      this.renderer.setPixelRatio(
        Math.min(
          devicePixelRatio,
          this.software ? 1 : 1.65,
          Math.sqrt((this.software ? 880000 : 2150000) / (w * h)),
        ),
      );
      this.renderer.setSize(w, h, false);
      pitchingCamera(this.pitchCam, a);
      const cam = this.batCam;
      const tight = Math.max(0, 1 - a);
      cam.aspect = a;
      cam.fov = 41;
      cam.position.set(0, 1.72, 4.48 + Math.max(0, 0.96 - a) * 3.2);
      cam.rotation.x = -0.075 + tight * 0.13;
      cam.updateProjectionMatrix();
      cam.projectionMatrix.elements[8] = -Math.min(0.28, tight * 0.68);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      cam.updateMatrixWorld();
      this.sky.repeat.x = Math.min(1, a / 1.85);
      this.sky.offset.x = (1 - this.sky.repeat.x) / 2;
    }
    this.sky.repeat.y = shot && shot.t > 0.14 ? 1.08 : 3.1;
    this.sky.offset.y = 0.82 - this.sky.repeat.y;
    if (live) {
      const cam = this.playCam;
      cam.top = height / 2;
      cam.bottom = -cam.top;
      cam.right = (height * a) / 2;
      cam.left = -cam.right;
      cam.position.set(focus.x, 120, focus.z + 90);
      cam.lookAt(focus.x, 0, focus.z);
      cam.updateProjectionMatrix();
    }
    this.used.clear();
    const { batter, pitcher, batting, home, away } = current(s);
    const off = s.game.top ? away : home,
      def = s.game.top ? home : away;

    const aim = contactPoint(batting && f.hit < 0 ? f.aim : f.target);
    let hand: T.Bone | undefined;
    const runnersScale = live && !shot ? Math.min(3.25, height / 28) : shot ? 1 : 1.5;
    const actionClock = live ? live.at : time;
    const running = shot && shot.clip.homer && shot.t > 0.5;
    if (running) {
      const k = Math.min(1, (shot.t - 0.5) / 4.6);
      this.actor(
        off,
        batter.number,
        'runner',
        { x: k * 19.4, z: -k * 19.4 },
        0.75 * pi,
        time,
        'run',
      );
    } else if (!live)
      this.actor(
        off,
        batter.number,
        'batter',
        { x: -0.97, z: 0 },
        0,
        time,
        f.swing ? 'swing' : f.ready ? 'ready' : 'idle',
        f.swing || f.ready,
        1,
        0,
        aim.y,
        aim.x,
        f,
      );
    for (let i = 0; i < stations.length; i++) {
      if (!live && i === 1) {
        // The catcher is behind the normal batting camera framing.
        if (tour || shot || pitching) {
          const receiving = f.hit < 0 && !!f.reset;
          const jersey = def.batters.find((b) => b.position === '捕手')!.number;
          this.actor(
            def,
            jersey,
            'catcher',
            stations[1],
            pi,
            time,
            f.flight >= 0 || receiving ? 'catch' : 'idle',
            receiving ? 0.6 + 0.4 * Math.min(1, (f.reset ?? 0) * 1.7) : 0.6 * Math.max(0, f.flight),
            1,
            0,
            aim.y,
            -aim.x,
            f,
          );
        }
        continue;
      }
      let p: XZ = live?.defense[i] ?? stations[i];
      if (running && i >= 6) {
        const goal = shot.clip.flight.at(shot.clip.end);
        const d = Math.hypot(goal.x - p.x, goal.z - p.z);
        const k = Math.min(0.76, Math.max(0, ((shot.t - 0.6) * (d < 64 ? 6 : 1.35)) / d));
        p = { x: p.x + (goal.x - p.x) * k, z: p.z + (goal.z - p.z) * k };
      }
      const n =
        i === 0
          ? pitcher.number
          : (def.batters.find((b) => b.position === positions[i])?.number ?? 9);
      const pose = live?.defense[i];
      const chasing = running && i >= 6;
      const angle = chasing
        ? Math.atan2(p.x - stations[i].x, p.z - stations[i].z)
        : (pose?.angle ?? Math.atan2(-p.x, -p.z));
      const y = i === 0 ? Math.max(0, 0.25 * (1 - Math.hypot(p.x, p.z + 18.44) / 2.75)) : 0;
      const model = this.actor(
        def,
        n,
        i === 0 && !live ? 'pitcher' : i === 1 ? 'catcher' : 'fielder',
        p,
        angle,
        pose?.strideTime ?? actionClock + i * 0.158,
        pose?.action ?? (chasing ? 'run' : i === 0 && f.wind ? 'pitch' : 'idle'),
        pose?.k ?? f.wind,
        live ? runnersScale : i === 0 ? moundScale : shot ? 1 : 1.52,
        y,
        pose?.height,
        undefined,
        i === 0 ? f : undefined,
      );
      if (
        (!live && i === 0 && f.wind > 0 && f.wind < 0.7 && f.flight < 0) ||
        (live && live.handler === i && live.throwing !== undefined && live.throwing < 0.13)
      )
        hand = model.throwHand;
    }
    if (live) {
      for (const r of live.runners) {
        this.actor(
          off,
          r.jersey!,
          'runner',
          r,
          r.angle,
          r.strideTime ?? actionClock + r.jersey! * 0.127,
          r.action,
          r.k,
          runnersScale,
        );
      }
    } else {
      s.game.bases.forEach((jersey, i) => {
        if (jersey)
          this.actor(
            off,
            jersey,
            'runner',
            bases[i + 1],
            i === 0 ? -2.4 : i === 1 ? -0.78 : 0.78,
            time,
            'idle',
            0,
            runnersScale,
          );
      });
    }
    for (const [id, pair] of this.actors) {
      if (!this.used.has(id)) {
        pair.model.visible = pair.shade.visible = false;
        if (this.actors.size > 22) {
          this.athletes.remove(pair.model, pair.shade);
          pair.model.dispose();
          this.actors.delete(id);
        }
      }
    }
    this.ball.visible = false;
    if (hand) {
      const p = hand.getWorldPosition(this.contact);
      this.setBall(
        p.x,
        p.y,
        p.z,
        live ? 0.056 * runnersScale : shot?.clip ? 0.057 : 0.077,
        actionClock,
      );
    } else if (live) {
      if (live.stage === 'chase' || live.stage === 'throw')
        this.setBall(
          live.ball.x,
          live.ball.y,
          live.ball.z,
          shot ? 0.061 : height * 0.008,
          actionClock,
        );
    } else if (f.departure) {
      const b = f.departure;
      this.setBall(b.x, b.y, b.z, shot ? 0.061 : 0.077, shot ? shot.t : time);
    } else if (f.flight >= 0 && f.hit < 0) {
      const p = delivery(f.kind, f.flight, origin, f.target, f.speed ?? 145);
      this.setBall(p.x, p.y, p.z, shot ? 0.057 : 0.077, f.flight * 1.42);
    }
    this.stadium.update(s, time);
    if (tour) {
      const wide = tour.subject === 'stadium',
        mound = tour.subject === 'pitcher';
      const cam = this.tourCam;
      const focusX = !wide && !mound ? -0.97 : 0,
        focusZ = wide ? -38 : mound ? -18.44 : 0;
      const distance = (wide ? 89 : mound ? 4.85 : 4.1) * tour.zoom * Math.max(1, 0.86 / a);
      cam.aspect = a;
      cam.position.set(
        focusX + distance * Math.sin(tour.angle),
        wide ? distance * 0.68 : mound ? 1.72 : 1.32,
        focusZ + distance * Math.cos(tour.angle),
      );
      cam.lookAt(focusX, wide ? 0 : mound ? 1.45 : 1.08, focusZ);
      cam.updateProjectionMatrix();
    }
    if (shot) broadcastCamera(this.director, shot, a);
    const camera = (this.active = shot
      ? this.director
      : tour
        ? this.tourCam
        : live
          ? this.playCam
          : pitching
            ? this.pitchCam
            : this.batCam);
    if (!this.cache || shot) {
      this.scene.background = this.sky.image ? this.sky : this.daylight;
    }
    if (shot && this.cache) {
      this.cacheKey = '';
      this.stadium.visible = true;
      this.renderer.render(this.scene, camera);
      return;
    }
    if (this.cache) {
      // Software WebGL spends most of its time rasterising the stands.
      // Reuse the field or plate view until
      // the camera or scoreboard changes. Actors remain live 3D geometry.
      const key = [
        tour?.subject,
        tour?.angle,
        tour?.zoom,
        this.size,
        this.sky.version,
        pitching,
        live ? height : 0,
        focus.x,
        focus.z,
        s.day,
        away.code,
        home.code,
        s.game.top,
        s.game.log.length,
        s.game.pitches,
        s.game.runs.join(','),
      ].join('|');
      if (this.cacheKey !== key) {
        this.cacheKey = key;
        const { width, height } = this.renderer.domElement;
        this.cache.setSize(width, height);
        this.scene.background = this.sky.image ? this.sky : this.daylight;
        this.stadium.visible = true;
        const visible = this.ball.visible;
        this.ball.visible = false;
        this.athletes.visible = false;
        this.renderer.setRenderTarget(this.cache);
        this.renderer.render(this.scene, camera);
        this.renderer.setRenderTarget(null);
        this.athletes.visible = true;
        this.ball.visible = visible;
        this.stadium.visible = false;
        this.scene.background = this.cache.texture;
      }
    }
    this.renderer.render(this.scene, camera);
  }
  plate(x: number, y: number, w: number, h: number) {
    const v = new T.Vector3(x * plateX, plateY - y * plateDY, 0).project(
      this.pitching ? this.pitchCam : this.batCam,
    );
    return { x: ((1 + v.x) * w) / 2, y: ((1 - v.y) * h) / 2 };
  }
  projectedBall(w: number, h: number) {
    return this.project(this.contact, w, h);
  }
  project(p: Position, w: number, h: number) {
    const v = new T.Vector3(p.x, p.y, p.z).project(this.active);
    return { x: ((1 + v.x) * w) / 2, y: ((1 - v.y) * h) / 2, visible: Math.abs(v.z) < 1 };
  }
}
