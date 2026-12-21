// Reads .xlsx (as saved by Excel: deflate + shared strings) and patches single cells.
// Unzip via DecompressionStream('deflate-raw'); XML via DOMParser (popup / helper window only).
import { makeZip } from './zip.js';

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** -> Map(path -> Uint8Array) in original order */
export async function unzip(buf) {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Not a zip / xlsx file');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = new Map();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('Bad zip directory');
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
    const lNameLen = dv.getUint16(local + 26, true);
    const lExtraLen = dv.getUint16(local + 28, true);
    const data = u8.subarray(local + 30 + lNameLen + lExtraLen, local + 30 + lNameLen + lExtraLen + csize);
    files.set(name, method === 0 ? data.slice() : method === 8 ? await inflate(data) : null);
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const parse = (bytes) => new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml');
const colIndex = (ref) => ref.replace(/\d+/g, '').split('').reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const rowIndex = (ref) => parseInt(ref.replace(/[A-Z]+/g, ''), 10) - 1;

function sheetPaths(files) {
  const wb = parse(files.get('xl/workbook.xml'));
  const rels = parse(files.get('xl/_rels/workbook.xml.rels'));
  const target = {};
  for (const r of rels.getElementsByTagName('Relationship')) target[r.getAttribute('Id')] = r.getAttribute('Target');
  const out = {};
  for (const s of wb.getElementsByTagNameNS(NS, 'sheet')) {
    const t = target[s.getAttributeNS(RELNS, 'id') || s.getAttribute('r:id')];
    out[s.getAttribute('name')] = 'xl/' + t.replace(/^\/?xl\//, '').replace(/^\//, '');
  }
  return out;
}

function sharedStrings(files) {
  const b = files.get('xl/sharedStrings.xml');
  if (!b) return [];
  return [...parse(b).getElementsByTagNameNS(NS, 'si')].map((si) => [...si.getElementsByTagNameNS(NS, 't')].map((t) => t.textContent).join(''));
}

/** -> { files, sheets: { [name]: string[][] } } (row-major, trimmed strings) */
export async function readXlsx(buf) {
  const files = await unzip(buf);
  const ss = sharedStrings(files);
  const sheets = {};
  for (const [name, path] of Object.entries(sheetPaths(files))) {
    const rows = [];
    for (const c of parse(files.get(path)).getElementsByTagNameNS(NS, 'c')) {
      const ref = c.getAttribute('r');
      const t = c.getAttribute('t');
      let v;
      if (t === 'inlineStr') v = [...c.getElementsByTagNameNS(NS, 't')].map((x) => x.textContent).join('');
      else {
        const raw = c.getElementsByTagNameNS(NS, 'v')[0]?.textContent ?? '';
        v = t === 's' ? ss[+raw] ?? '' : raw;
      }
      (rows[rowIndex(ref)] ||= [])[colIndex(ref)] = String(v).trim();
    }
    sheets[name] = Array.from(rows, (r) => Array.from(r || [], (x) => x ?? ''));
  }
  return { files, sheets };
}

/** Key/value sheet (Field | Value) -> object */
export const kv = (rows = []) => Object.fromEntries(rows.slice(1).filter((r) => r?.[0]).map((r) => [r[0], r[1] ?? '']));

/** Table sheet (header row) -> array of objects */
export const table = (rows = []) => {
  const [head = [], ...body] = rows;
  return body.filter((r) => r?.some((x) => x)).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * Sets the Value cell (column B) of the row whose column A == field in a key/value sheet.
 * Rewrites only that sheet's XML; every other zip part is kept byte-identical. Returns a Blob.
 */
export async function patchKvCell(buf, sheetName, field, value) {
  const { files, sheets } = await readXlsx(buf);
  const path = sheetPaths(files)[sheetName];
  if (!path) throw new Error(`Sheet "${sheetName}" not found`);
  const r = sheets[sheetName].findIndex((row, i) => i > 0 && row?.[0] === field);
  if (r < 0) throw new Error(`Row "${field}" not found in ${sheetName}`);
  const ref = `B${r + 1}`;
  const xml = new TextDecoder().decode(files.get(path));
  const cell = `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(value)}</t></is></c>`;
  const rowRe = new RegExp(`(<row[^>]*\\br="${r + 1}"[^>]*>)([\\s\\S]*?)(</row>)`);
  const m = xml.match(rowRe);
  let out;
  if (!m) throw new Error(`Row ${r + 1} missing in sheet XML`);
  const cellRe = new RegExp(`<c[^>]*\\br="${ref}"[^>]*?(?:/>|>[\\s\\S]*?</c>)`);
  if (cellRe.test(m[2])) {
    // keep the cell's style attribute
    const style = (m[2].match(cellRe)[0].match(/\bs="(\d+)"/) || [])[1];
    out = xml.replace(rowRe, (_, a, body, z) => a + body.replace(cellRe, style ? cell.replace('<c ', `<c s="${style}" `) : cell) + z);
  } else {
    // insert after column A
    out = xml.replace(rowRe, (_, a, body, z) => a + body.replace(/(<c[^>]*\br="A\d+"[^>]*?(?:\/>|>[\s\S]*?<\/c>))/, `$1${cell}`) + z);
  }
  files.set(path, new TextEncoder().encode(out));
  return makeZip([...files].map(([p, data]) => ({ path: p, data })), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
