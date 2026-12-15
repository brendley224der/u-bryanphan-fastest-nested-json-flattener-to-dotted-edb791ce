// Fastest Nested JSON Flattener to Dotted CSV.
//
// Reads the only file in /input (a JSON array of objects), flattens nested
// plain objects into dotted column names, keeps arrays as compact JSON,
// and writes deterministic CSV to /output/<id>.out: columns sorted by
// JavaScript's default string order, LF line ends (final LF included),
// a field quoted exactly when it holds a comma, quote, LF or CR.
//
// Speed notes (least CPU wins): one JSON.parse, one recursive walk that
// records each row as parallel arrays of column ids and finished cell
// text (quoting done once, at record time), column ids from a
// null-prototype object so __proto__/constructor keys are ordinary, then
// a single remap from first-seen ids to sorted positions. Sparse tables
// build each line from comma runs between present cells instead of
// materialising every empty cell; dense tables reuse one cells array and
// join. Output is flushed in ~64 KiB pieces.
import { readdirSync, readFileSync, openSync, writeSync, closeSync } from 'node:fs';

const name = readdirSync('/input')[0];
const data = JSON.parse(readFileSync('/input/' + name, 'utf8'));

function quote(s) {
  if (s.indexOf(',') < 0 && s.indexOf('"') < 0 &&
      s.indexOf('\n') < 0 && s.indexOf('\r') < 0) return s;
  return '"' + s.replace(/"/g, '""') + '"';
}

const columns = Object.create(null); // column name -> first-seen id
const colNames = [];
const rows = new Array(data.length);
let totalCells = 0;

function walk(obj, prefix, rc, rv) {
  for (const k in obj) {
    const v = obj[k];
    const col = prefix + k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      walk(v, col + '.', rc, rv);
      continue;
    }
    let id = columns[col];
    if (id === undefined) {
      id = colNames.length;
      columns[col] = id;
      colNames.push(col);
    }
    rc.push(id);
    // null -> empty; string -> itself; array -> compact JSON;
    // number/boolean -> String(), which matches JSON.stringify here.
    rv.push(v === null ? '' :
      typeof v === 'string' ? quote(v) :
      typeof v === 'object' ? quote(JSON.stringify(v)) : String(v));
  }
}

for (let i = 0; i < data.length; i++) {
  const rc = [], rv = [];
  walk(data[i], '', rc, rv);
  totalCells += rc.length;
  rows[i] = [rc, rv];
}

const names = colNames.slice().sort();
const ncols = names.length;
const remap = new Array(ncols); // first-seen id -> sorted position
for (let i = 0; i < ncols; i++) remap[columns[names[i]]] = i;

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
const fd = openSync('/output/' + outName, 'w');
let buf = names.map(quote).join(',') + '\n';

if (totalCells * 8 < ncols * rows.length) {
  // Sparse: sort each row's present cells by position (position and row
  // index packed into one number; a row holds far fewer than 2^20 cells
  // in a 4 MiB input) and emit comma runs for the empty stretches.
  for (let r = 0; r < rows.length; r++) {
    const rc = rows[r][0], rv = rows[r][1];
    const keys = new Array(rc.length);
    for (let j = 0; j < rc.length; j++) keys[j] = remap[rc[j]] * 1048576 + j;
    keys.sort((a, b) => a - b);
    let line = '', prev = -1;
    for (let j = 0; j < keys.length; j++) {
      const p = Math.floor(keys[j] / 1048576);
      const commas = prev < 0 ? p : p - prev;
      if (commas) line += ','.repeat(commas);
      line += rv[keys[j] % 1048576];
      prev = p;
    }
    const tail = prev < 0 ? ncols - 1 : ncols - 1 - prev;
    if (tail > 0) line += ','.repeat(tail);
    buf += line + '\n';
    if (buf.length >= 65536) { writeSync(fd, buf); buf = ''; }
  }
} else {
  const cells = new Array(ncols).fill('');
  for (let r = 0; r < rows.length; r++) {
    const rc = rows[r][0], rv = rows[r][1];
    for (let j = 0; j < rc.length; j++) cells[remap[rc[j]]] = rv[j];
    buf += cells.join(',') + '\n';
    for (let j = 0; j < rc.length; j++) cells[remap[rc[j]]] = '';
    if (buf.length >= 65536) { writeSync(fd, buf); buf = ''; }
  }
}
if (buf) writeSync(fd, buf);
closeSync(fd);
