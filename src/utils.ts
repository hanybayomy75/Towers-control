import { Building } from './types';

// Number formatting utilities for Arabic
export function f(n: number): string {
  return Number(n).toLocaleString('ar-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fn(n: number): string {
  return Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function getBuildingTotalApts(b: Building): number {
  if (b.id === 'brg_almoataz_10') {
    return 11 * 14 + 7; // 161
  }
  return b.floors * b.aptsPerFloor;
}

export function getAptDetails(b: Building, idx: number): { floor: number; ltr: string; label: string; longLabel: string } {
  if (b.id === 'brg_almoataz_10') {
    let floor = 1;
    let aptNumInFloor = 1;
    if (idx < 11 * 14) {
      floor = Math.floor(idx / 14) + 1;
      aptNumInFloor = (idx % 14) + 1;
    } else {
      floor = 12;
      aptNumInFloor = (idx - 11 * 14) + 1;
    }
    const labelNum = floor * 100 + aptNumInFloor;
    const labelStr = labelNum.toString();
    return {
      floor,
      ltr: labelStr,
      label: labelStr,
      longLabel: `شقة ${labelStr} — الدور ${floor}`,
    };
  }

  // Generic building numbering:
  const fl = Math.floor(idx / b.aptsPerFloor) + 1;
  const aptSubIndex = idx % b.aptsPerFloor;
  
  // If b.aptLetters contains numbers, or is numeric/large floor sizes, use 101/201 style
  const isNumeric = b.aptLetters && b.aptLetters.length > 0 && b.aptLetters.every(x => !isNaN(Number(x)));
  
  if (isNumeric || b.aptsPerFloor > 4) {
    const aptNumInFloor = aptSubIndex + 1;
    const labelNum = fl * 100 + aptNumInFloor;
    const labelStr = labelNum.toString();
    return {
      floor: fl,
      ltr: labelStr,
      label: labelStr,
      longLabel: `شقة ${labelStr} — الدور ${fl}`,
    };
  }

  const ltr = (b.aptLetters && b.aptLetters[aptSubIndex]) || String(aptSubIndex + 1);
  return {
    floor: fl,
    ltr,
    label: `${fl}${ltr}`,
    longLabel: `شقة ${fl}${ltr} — الدور ${fl}`,
  };
}

export function esc(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Draw rounded rectangle on Canvas
interface CornerRadius {
  tl: number;
  tr: number;
  bl: number;
  br: number;
}

export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | CornerRadius,
  fill: boolean,
  stroke: boolean
) {
  let radius: CornerRadius;
  if (typeof r === 'number') {
    radius = { tl: r, tr: r, bl: r, br: r };
  } else {
    radius = r;
  }

  ctx.beginPath();
  ctx.moveTo(x + radius.tl, y);
  ctx.lineTo(x + w - radius.tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius.tr);
  ctx.lineTo(x + w, y + h - radius.br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius.br, y + h);
  ctx.lineTo(x + radius.bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius.bl);
  ctx.lineTo(x, y + radius.tl);
  ctx.quadraticCurveTo(x, y, x + radius.tl, y);
  ctx.closePath();

  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

// Legacy-compatible client-side ZIP/DOCX compiler
export function buildZip(files: Record<string, string>): Uint8Array {
  const enc = new TextEncoder();
  const entries: any[] = [];
  let offset = 0;
  const names = Object.keys(files);

  const crcTable = getCrcTable();

  function crc32b(buf: Uint8Array): number {
    let crc = 0xffffffff;
    for (let n = 0; n < buf.length; n++) {
      crc = crcTable[(crc ^ buf[n]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const data = enc.encode(files[name]);
    const nb = enc.encode(name);
    const crc = crc32b(data);
    const dd = dosdt(new Date());

    const lh = new Uint8Array(30 + nb.length);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, dd.t, true);
    dv.setUint16(12, dd.d, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, data.length, true);
    dv.setUint32(22, data.length, true);
    dv.setUint16(26, nb.length, true);
    dv.setUint16(28, 0, true);
    lh.set(nb, 30);

    entries.push({ lh, data, nb, crc, off: offset, dd });
    offset += lh.length + data.length;
  }

  const cds: Uint8Array[] = [];
  for (let j = 0; j < entries.length; j++) {
    const e = entries[j];
    const ch = new Uint8Array(46 + e.nb.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, e.dd.t, true);
    cv.setUint16(14, e.dd.d, true);
    cv.setUint32(16, e.crc, true);
    cv.setUint32(20, e.data.length, true);
    cv.setUint32(24, e.data.length, true);
    cv.setUint16(28, e.nb.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, e.off, true);
    ch.set(e.nb, 46);
    cds.push(ch);
  }

  const cdtot = cds.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdtot, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const parts: Uint8Array[] = [];
  for (let k = 0; k < entries.length; k++) {
    parts.push(entries[k].lh);
    parts.push(entries[k].data);
  }
  for (let l = 0; l < cds.length; l++) {
    parts.push(cds[l]);
  }
  parts.push(eocd);

  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (let m = 0; m < parts.length; m++) {
    out.set(parts[m], pos);
    pos += parts[m].length;
  }
  return out;
}

function dosdt(d: Date) {
  return {
    t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    d: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

let crcTableCache: Uint32Array | null = null;
function getCrcTable(): Uint32Array {
  if (crcTableCache) return crcTableCache;
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c;
  }
  crcTableCache = table;
  return table;
}

export function dlBlob(blob: Blob, fname: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fname;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 3000);
}
