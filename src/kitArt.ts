import * as T from 'three';
import type { Player } from './engine';
import { clubBranding } from './data/clubs';

const wordmarks = [
  'Sky Blues',
  'Falcons',
  'Braves',
  'North Bears',
  'Liners',
  'Thunders',
  'Anchors',
  'Crimsons',
  'Miyabi',
  'Griffins',
  'Waves',
  'Raiders',
];
const complexion = [0xf3ab79, 0xed9861, 0xfac092, 0xe79662, 0xcd8052, 0xf2a977];
const hairstyles = [0x151623, 0x34212a, 0x251b1b, 0x503024, 0x161222];

// Stable across games, club transfers, and switching from the batter to a runner.
// Use the name rather than the mutable shirt number for roster players.
export function lookOf(player: Player | number) {
  let id = 0;
  for (const c of String(typeof player === 'number' ? player : player.name))
    id = (Math.imul(id, 31) + c.charCodeAt(0)) >>> 0;
  const power = typeof player === 'number' ? 70 : player.power;
  const build = power ? T.MathUtils.clamp((power - 68) / 245, -0.048, 0.102) : 0.025;
  return {
    skin: complexion[id % complexion.length],
    hair: hairstyles[(id >>> 5) % hairstyles.length],
    jaw: 0.95 + ((id >>> 2) % 7) * 0.02,
    brow: 0.11 + ((id >>> 7) % 5) * 0.034,
    paint: power >= 85 || id % 5 === 1,
    width: 0.997 + build + (((id >>> 4) % 5) - 2) * 0.009,
    phase: (id % 113) / 113,
  };
}

// Club wordmarks, individual nameplates and the cap are regions of one atlas.
// Keep the bottom swatch white for geometry that uses vertex colours.
export function lettering(
  team: number,
  jersey: number,
  name: string,
  primary: number,
  secondary: number,
  distant: boolean,
  helmet: boolean,
) {
  const cvs = document.createElement('canvas');
  const scale = distant ? 0.5 : 2;
  cvs.width = 512 * scale;
  cvs.height = 288 * scale;
  const c = cvs.getContext('2d')!;
  c.scale(scale, scale);
  const blue = '#' + primary.toString(16).padStart(6, '0');
  const dark = '#' + secondary.toString(16).padStart(6, '0');
  c.fillStyle = 'white';
  c.fillRect(0, 0, 512, 288);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  const cloth = c.createLinearGradient(0, 0, 0, 128);
  cloth.addColorStop(0, '#e1e6f0');
  cloth.addColorStop(0.22, '#fafbff');
  cloth.addColorStop(0.63, '#f7f8fc');
  cloth.addColorStop(1, '#ccd5e3');
  c.fillStyle = cloth;
  c.fillRect(0, 0, 512, 128);
  if ([0, 3, 5, 7, 10].includes(team)) {
    c.save();
    c.globalAlpha = 0.24;
    c.fillStyle = dark;
    for (let i = 0; i < 512; i += 16) c.fillRect(i - 0.42, 0, 0.84, 128);
    c.restore();
  }
  for (const x of [0, 256]) {
    const side = c.createLinearGradient(x - 48, 0, x + 48, 0);
    side.addColorStop(0, '#0b174300');
    side.addColorStop(0.5, '#0b17432e');
    side.addColorStop(1, '#0b174300');
    c.fillStyle = side;
    c.fillRect(x - 48, 0, 96, 128);
  }
  // Placket, collar piping, snaps and a small woven patch at the front hem.
  c.strokeStyle = blue;
  c.lineWidth = 1.65;
  for (const sign of [-1, 1]) {
    c.beginPath();
    c.moveTo(128 + sign * 3, 126);
    c.lineTo(128 + sign * 3, 28);
    c.quadraticCurveTo(128 + sign * 22, 19, 128 + sign * 36, 0);
    c.stroke();
  }
  for (const y of [29, 74, 91, 108]) {
    c.beginPath();
    c.arc(128, y, 1.9, 0, Math.PI * 2);
    c.fillStyle = '#fcfcff';
    c.fill();
    c.strokeStyle = '#7d8795';
    c.lineWidth = 0.7;
    c.stroke();
  }
  c.fillStyle = dark;
  c.fillRect(154, 109, 20, 9);
  c.fillStyle = '#e3e9f4';
  c.fillRect(156, 111, 16, 5);
  c.fillStyle = blue;
  c.fillRect(157, 112, 4, 3);
  c.save();
  c.translate(128, 63);
  c.rotate(-0.1);
  c.font = 'italic 900 36px Georgia,serif';
  c.lineWidth = 6;
  c.strokeStyle = 'white';
  c.strokeText(wordmarks[team], 0, 0, 135);
  c.lineWidth = 2.5;
  c.strokeStyle = dark;
  c.strokeText(wordmarks[team], 0, 0, 135);
  c.fillText(wordmarks[team], 0, 0, 135);
  c.beginPath();
  c.moveTo(-53, 4);
  c.quadraticCurveTo(13, 1, 61, 6);
  c.lineTo(61, 11);
  c.quadraticCurveTo(10, 4, -53, 6);
  c.fill();
  c.restore();
  c.font = '1000 30px sans-serif';
  c.lineWidth = 1.6;
  c.strokeStyle = dark;
  c.strokeText('' + jersey, 94, 102, 40);
  c.fillText('' + jersey, 94, 102, 40);
  c.font = '900 18px sans-serif';
  c.fillStyle = dark;
  const step = Math.min(16, 113 / name.length);
  for (let i = 0; i < name.length; i++) {
    const x = step * (i - (name.length - 1) * 0.5);
    c.save();
    c.translate(384 + x, 34 + x * x * 0.002);
    c.rotate(x * 0.004);
    c.fillText(name[i], 0, 0, step * 0.94);
    c.restore();
  }
  c.save();
  c.translate(384, 113);
  c.scale(1, 0.82);
  c.font = '1000 100px Arial,sans-serif';
  c.fillStyle = blue;
  for (const [width, color] of [
    [10, dark],
    [6, 'white'],
    [2, blue],
  ] as const) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.strokeText('' + jersey, 0, 0, 103);
  }
  c.fillText('' + jersey, 0, 0, 103);
  c.restore();
  const hat = c.createLinearGradient(0, 130, 0, 256);
  hat.addColorStop(0, blue);
  hat.addColorStop(0.65, blue);
  hat.addColorStop(1, dark);
  c.fillStyle = hat;
  c.fillRect(0, 130, 512, 126);
  for (let n = 0; n < 6; n++) {
    const x = 128 + ((n - 1) * 512) / 6;
    c.fillStyle = '#07112842';
    c.fillRect(x - 1, 130, 1.6, 124);
    c.fillStyle = '#ffffff26';
    c.fillRect(x + 1, 130, 1.1, 124);
    const vent = x + 42;
    c.fillStyle = dark;
    c.beginPath();
    c.ellipse(vent, 177, helmet ? 9 : 4, helmet ? 4 : 3, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#ffce46';
  c.fillRect(0, 249, 512, 2);
  c.fillStyle = 'white';
  c.font = 'italic 1000 71px Georgia,serif';
  c.strokeStyle = dark;
  c.lineWidth = 7;
  const logo = clubBranding[team].code[0];
  c.strokeText(logo, 128, 229);
  c.fillText(logo, 128, 229);
  c.font = '900 31px sans-serif';
  c.fillText('' + jersey, 384, 234);

  const t = new T.CanvasTexture(cvs);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
