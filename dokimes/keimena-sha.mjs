// formes · Δοκιμή αποτυπώματος ΠΑΓΩΜΕΝΩΝ ΚΕΙΜΕΝΩΝ (CDPS-76/6/16, 18/12/2026).
// Κάθε αρχείο του keimena/ πρέπει να έχει ακριβώς το sha256 που γράφει το keimena/TREXOUSES.json — ώστε κανένα παγωμένο
// κείμενο να μην αλλάζει σιωπηλά. Ελέγχει: (1) κάθε τρέχουσα έκδοση (kodikoi.*.trexousa) υπάρχει και ταιριάζει·
// (2) κάθε παλιά έκδοση (palies) υπάρχει και ταιριάζει· (3) κανένα .md κειμένου στο keimena/ που να μη γράφεται στο TREXOUSES.json.
// Χωρίς εξαρτήσεις.   node dokimes/keimena-sha.mjs [φάκελος keimena]   (προεπιλογή: keimena/ δίπλα στο dokimes/)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RIZA = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'keimena'));
const lathi = [];
let elegxoi = 0;
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let T;
try { T = JSON.parse(fs.readFileSync(path.join(RIZA, 'TREXOUSES.json'), 'utf8')); }
catch (e) { console.log('❌ δεν διαβάζεται το TREXOUSES.json: ' + e.message); process.exit(1); }

const anamenomena = new Map();   // σχετική διαδρομή → sha256 που γράφει το TREXOUSES.json
for (const [kod, x] of Object.entries(T.kodikoi || {})) {
  if (!x || !/^v\d+\.\d+$/.test(String(x.trexousa)) || !/^[0-9a-f]{64}$/.test(String(x.sha256))) { lathi.push(`${kod}: λείπει/λάθος trexousa ή sha256`); continue; }
  anamenomena.set(`${kod}/${x.trexousa}.md`, x.sha256);
}
for (const [k, h] of Object.entries(T.palies || {})) {
  if (!/^[^/]+\/v\d+\.\d+$/.test(k) || !/^[0-9a-f]{64}$/.test(String(h))) { lathi.push(`palies «${k}»: λάθος μορφή`); continue; }
  anamenomena.set(`${k}.md`, h);
}
for (const [rel, h] of anamenomena) {
  elegxoi++;
  const f = path.join(RIZA, rel);
  if (!fs.existsSync(f)) { lathi.push(`${rel}: λείπει το αρχείο`); continue; }
  const pragmatiko = sha(f);
  if (pragmatiko !== h) lathi.push(`${rel}: sha256 ${pragmatiko.slice(0, 12)}… ≠ ${h.slice(0, 12)}… του TREXOUSES.json — το παγωμένο κείμενο άλλαξε`);
}
for (const d of fs.readdirSync(RIZA, { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  for (const f of fs.readdirSync(path.join(RIZA, d.name))) {
    if (!f.endsWith('.md')) continue;
    const rel = `${d.name}/${f}`;
    if (!anamenomena.has(rel)) lathi.push(`${rel}: κείμενο που ΔΕΝ γράφεται στο TREXOUSES.json (ούτε τρέχουσα ούτε παλιά)`);
  }
}
if (lathi.length) { console.log(lathi.map((l) => '❌ ' + l).join('\n')); console.log(`\n✗ παγωμένα κείμενα: ${lathi.length} πρόβλημα(τα) σε ${elegxoi} εκδόσεις`); process.exit(1); }
console.log(`✓ παγωμένα κείμενα: ${elegxoi} εκδόσεις, όλες με το sha256 του TREXOUSES.json`);
