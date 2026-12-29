import * as T from 'three';
import { Athlete } from './players3d';
import { Stadium } from './stadium3d';
import { current, type Season } from './engine';
import { stations, positions, bases, type LivePlay, type XZ } from './live';
import type { Frame } from './field';

const pi = Math.PI;
export const plateX = 0.36,
  plateY = 0.93,
  plateDY = 0.44;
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
  private tourCam = new T.PerspectiveCamera(43, 1, 0.1, 460);
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private batCam = new T.PerspectiveCamera(41, 1, 0.12, 430);
  private playCam = new T.OrthographicCamera(-30, 30, 32, -32, 1, 400);
  private stadium = new Stadium();
  private ball = baseball();
  private sun = new T.DirectionalLight(0xfff6e2, 2.15);
  private sky = new T.TextureLoader().load('./sky.png');
  private actors = new Map<string, { model: Athlete; shade: T.Mesh }>();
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
    this.sky.repeat.y = 3.1;
    this.sun.position.set(-22, 39, 13);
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
      new T.HemisphereLight(0xffffff, 0xffe3cd, 2.05),
    );
    this.scene.fog = new T.FogExp2(0x9cd4fa, 0.002);
    this.scene.background = this.sky;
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
    team: number,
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
  ) {
    const key = team + '-' + jersey + '-' + role;
    this.used.add(key);
    let pair = this.actors.get(key);
    if (!pair) {
      const model = new Athlete(team, jersey, role);
      model.traverse((p) => {
        if ((p as T.Mesh).isMesh) {
          p.castShadow = true;
          p.frustumCulled = false;
        }
      });
      const shade = new T.Mesh(this.pad, this.shade);
      shade.rotation.x = -pi / 2;
      pair = { model, shade };
      this.actors.set(key, pair);
      this.athletes.add(model, shade);
    }
    const { model, shade } = pair;
    model.visible = shade.visible = true;
    model.position.set(pos.x, y, pos.z);
    model.rotation.y = angle;
    model.scale.setScalar(scale);
    model.pose(time, action, k, height, aimX);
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
    live: LivePlay | undefined,
    height: number,
    focus: XZ,
    tour?: Tour,
  ) {
    const a = w / h;
    const idle = !live && !f.wind && !f.swing && f.hit < 0;
    if (
      idle &&
      !tour &&
      this.lastTime >= 0 &&
      time - this.lastTime < 0.038 &&
      this.size === w * 10000 + h
    )
      return;
    this.lastTime = time;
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
      this.sky.offset.y = 0.82 - this.sky.repeat.y;
    }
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
    const mapHeight = (value: number) => plateY - value * plateDY;
    const aim = batting ? f.aim : f.target;
    if (!live)
      this.actor(
        off.id,
        batter.number,
        'batter',
        { x: -0.97, z: 0 },
        0,
        time,
        f.swing ? 'swing' : 'idle',
        f.swing,
        1,
        0,
        mapHeight(aim.y),
        aim.x * plateX,
      );
    for (let i = 0; i < stations.length; i++) {
      if (!live && i === 1) continue;
      const p = live?.defense[i] ?? stations[i];
      const n =
        i === 0
          ? pitcher.number
          : (def.batters.find((b) => b.position === positions[i])?.number ?? 9);
      const pose = live?.defense[i];
      const active = live?.handler === i;
      const throwing = active && live?.throwTo;
      const catching = active && live.stage === 'glove';
      const angle = pose?.angle ?? Math.atan2(-p.x, -p.z);
      const y = i === 0 ? Math.max(0, 0.25 * (1 - Math.hypot(p.x, p.z + 18.44) / 2.75)) : 0;
      this.actor(
        def.id,
        n,
        i === 0 && !live ? 'pitcher' : 'fielder',
        p,
        angle,
        time,
        pose?.running
          ? 'run'
          : throwing
            ? 'throw'
            : catching
              ? 'catch'
              : !live && i === 0 && f.wind
                ? 'pitch'
                : 'idle',
        throwing
          ? Math.min(1, throwing.elapsed * 3.6)
          : catching
            ? Math.min(1, live.gloveTime * 4)
            : f.wind,
        live ? Math.min(3.25, height / 28) : i === 0 ? 1.26 : 1.52,
        y,
      );
    }
    if (live) {
      for (const r of live.runners)
        if (r.active)
          this.actor(
            off.id,
            r.jersey,
            'runner',
            r.point,
            r.facing,
            time,
            r.moving ? 'run' : 'idle',
            0,
            Math.min(3.25, height / 28),
          );
    } else {
      s.game.bases.forEach((jersey, i) => {
        if (jersey)
          this.actor(
            off.id,
            jersey,
            'runner',
            bases[i + 1],
            i === 0 ? -2.4 : i === 1 ? -0.78 : 0.78,
            time,
            'idle',
            0,
            1.5,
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
    if (live) {
      this.setBall(live.ball.x, live.ball.y, live.ball.z, height * 0.0085, time);
    } else if (f.departure) {
      const b = f.departure,
        weight = Math.max(0, 1 - f.hit * 4);
      this.setBall(
        b.x + weight * f.target.x * plateX,
        b.y + weight * (mapHeight(f.target.y) - 1),
        b.z,
        0.077,
        time,
      );
    } else if (f.hit >= 0 && f.hit < 1) {
      const k = f.hit;
      if (f.grounder)
        this.setBall(
          f.target.x * plateX + f.direction * 15 * k,
          Math.abs(mapHeight(f.target.y) * (1 - 5 * k)) + 0.06,
          -k * 24,
          0.074,
          time,
        );
      else
        this.setBall(
          f.target.x * plateX + f.direction * 66 * k,
          mapHeight(f.target.y) + Math.sin(k * pi) * (f.homer ? 32 : 14),
          -k * (f.homer ? 124 : 33),
          0.072 + k * 0.42,
          time,
        );
    } else if (f.flight >= 0 && f.hit < 0) {
      const k = f.flight,
        curve = f.kind === 'カーブ' ? 1 : f.kind === 'スライダー' ? -0.91 : 0;
      const bend = f.kind === 'フォーク' ? 0.61 : curve ? 0.44 : 0.23;
      this.setBall(
        -0.55 * (1 - k) + f.target.x * plateX * k + curve * 0.33 * Math.sin(pi * k),
        2.4 * (1 - k) + mapHeight(f.target.y) * k + bend * Math.sin(pi * k),
        -17.75 * (1 - k),
        0.077,
        time,
      );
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
    const camera = tour ? this.tourCam : live ? this.playCam : this.batCam;
    if (this.cache) {
      // Software WebGL spends most of its time rasterising the stands.
      // Both cameras are stationary during a play, so reuse that pass until
      // the camera or scoreboard changes. Actors remain live 3D geometry.
      const key = [
        tour?.subject,
        tour?.angle,
        tour?.zoom,
        this.size,
        this.sky.version,
        live ? height : 0,
        focus.x,
        focus.z,
        s.day,
        s.game.top,
        s.game.pitches,
        s.game.runs.join(','),
      ].join('|');
      if (this.cacheKey !== key) {
        this.cacheKey = key;
        const { width, height } = this.renderer.domElement;
        this.cache.setSize(width, height);
        this.scene.background = this.sky;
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
    const v = new T.Vector3(x * plateX, plateY - y * plateDY, 0).project(this.batCam);
    return { x: ((1 + v.x) * w) / 2, y: ((1 - v.y) * h) / 2 };
  }
  projectedBall(w: number, h: number) {
    const v = this.contact.clone().project(this.batCam);
    return { x: ((1 + v.x) * w) / 2, y: ((1 - v.y) * h) / 2 };
  }
}
