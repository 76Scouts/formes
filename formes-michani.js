/* formes.76.life — η μηχανή των φορμών. Ζωγραφίζει μία φόρμα από τον ορισμό της
   (window.FORMA, γραμμένος μέσα στη σελίδα από το build.py) και την υποβάλλει στη
   forms-submit. Δεν κρατά τίποτα: ούτε cookies, ούτε αποθήκευση στον browser. */
(function () {
  'use strict';
  var F = window.FORMA, API = window.FORMES_API;
  /* Η forms-submit εκτελείται ΠΑΝΤΑ στη Φρανκφούρτη, όπου η βάση των ανοιχτών (Δήλωση §9).
     Χωρίς αυτό, από την Κύπρο εκτελείται στη Ζυρίχη (eu-central-2) — έλεγχος 22/11/2026. */
  var PERIOXI = 'forceFunctionRegion=eu-central-1';
  var root = document.getElementById('forma');
  if (!F || !root) return;
  var sel = 0, times = {}, stelnei = false;
  /* CDPS-76/6/20: ο σέρβερ δίνει σε κάθε GET μια υπογεγραμμένη «ώρα ανοίγματος» (ora). Την κρατάμε στη μνήμη και την
     στέλνουμε πίσω στην υποβολή. Δεν εμφανίζεται πουθενά, δεν αποθηκεύεται. Χωρίς ora (π.χ. χωρίς δίκτυο) δεν στέλνουμε τίποτα. */
  var ORA = null;
  /* 2027-01-04: προσωπικό κλειδί μετά το «#» (#t= από τον λογαριασμό του γονέα, #e= για όποιον άργησε). Το «#» δεν φεύγει ποτέ προς διακομιστή·
     το παίρνουμε στη μνήμη και το σβήνουμε αμέσως από τη διεύθυνση, ώστε να μη μείνει σε ιστορικό ή προώθηση. */
  var PROS = (function () {
    var m = /^#([te])=([A-Za-z0-9_-]{43})$/.exec(location.hash || ''), o = {};
    if (m) o[m[1] === 't' ? '_eis' : '_ekpr'] = m[2];
    if (/^#[te]=/.test(location.hash || '')) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* συνέχεια */ }
    return o;
  })();
  var EKPR = PROS._ekpr ? '&ekpr=1' : '';
  function kratiseOra(j) { if (j && typeof j.ora === 'string' && j.ora) ORA = j.ora; }
  /* v2 (30/11/2026, πύλη · forms-submit v10b): ΕΝΑ τυχαίο κλειδί ανά άνοιγμα σελίδας («_kleidi», UUID v4), ίδιο σε κάθε
     ξαναπάτημα «Υποβολή» — ο σέρβερ κρατά τη δήλωση ΜΙΑ φορά (διπλό κλικ). Μόνο στη μνήμη· δεν αποθηκεύεται, δεν εμφανίζεται. */
  var KLEIDI = (function () {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* συνέχεια */ }
    try {
      var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
      var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    } catch (e) { return null; }
  })();
  /* v2: ο ορισμός και τα παγωμένα κείμενα από τον σέρβερ (GET ?orismos=1). Τα κείμενα έρχονται είτε δίπλα είτε μέσα στον ορισμό. */
  function paroOrismo(d) {
    if (!(d && d.orismos && d.orismos.selides && d.ekdosi != null)) return false;
    F.selides = d.orismos.selides; F.eidos = d.orismos.eidos; F.ekdosi = d.ekdosi; F.enimerosi = d.orismos.enimerosi; F.oroi = d.orismos.oroi;
    F.keimena = d.keimena || d.orismos.keimena; F.timi = d.orismos.timi;
    if (F.geniki && d.orismos.titlos) {   /* f.html?f=… : ο τίτλος έρχεται από τον ορισμό */
      F.titlos = d.orismos.titlos; document.title = F.titlos;
      var h = document.getElementById('f-titlos'); if (h) h.textContent = F.titlos;
    }
    return true;
  }

  function el(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    for (k in (attrs || {})) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'cls') e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function kleisto(msg) {
    root.innerHTML = '';
    root.appendChild(el('div', { cls: 'f-kleisti', role: 'status', text: msg || 'Η φόρμα έκλεισε.' }));
  }
  if (F.kleisti && !EKPR) return kleisto();

  /* 24/12/2026: λογική εμφάνισης — ΙΔΙΟΣ κανόνας με τον σέρβερ (orismos.ts · fainetai). Ό,τι δεν φαίνεται δεν ελέγχεται και δεν στέλνεται. */
  /* Η τιμή ενός πεδίου ΟΠΩΣ ΤΗ ΒΛΕΠΕΙ Ο ΣΕΡΒΕΡ: κρυμμένο πεδίο = χωρίς τιμή, κι ας έχει απαντηθεί πριν κρυφτεί. */
  function timiOrati(key, v8) {
    for (var i = 0; i < F.selides.length; i++) for (var j = 0; j < F.selides[i].pedia.length; j++) {
      var p = F.selides[i].pedia[j]; if (p.key !== key) continue;
      return (v8 || 0) < 8 && fainetai(F.selides[i].an, (v8 || 0) + 1) && fainetai(p.an, (v8 || 0) + 1) ? times[key] : undefined;
    }
    return undefined;
  }
  function fainetai(an, v8) {
    if (!an) return true;
    var v = timiOrati(an.pedio, v8), th = Array.isArray(an.iso) ? an.iso : an.iso === undefined ? null : [an.iso];
    var nai = th === null ? !(v == null || v === '' || (Array.isArray(v) && !v.length))
      : Array.isArray(v) ? v.some(function (x) { return th.indexOf(String(x)) >= 0; }) : th.indexOf(String(v == null ? '' : v)) >= 0;
    return an.oxi ? !nai : nai;
  }
  /* CDPS-76/5/74 (23/12/2026): συγκατάθεση υγείας. Χωρίς το τσεκ, ό,τι γράφτηκε για υγεία ΔΕΝ ζητείται και ΔΕΝ στέλνεται — ίδιος κανόνας με τον σέρβερ (synDothike). */
  var SYN = /^syn_ygeia(_melos)?$/, KAT = { diatrofi: ['dietary_yes'], allergies: ['allergy_food', 'allergy_drugs', 'allergy_other'], pathiseis: ['chronic'], farmaka: ['on_medication'] };
  function synPedia() { var o = []; F.selides.forEach(function (s) { s.pedia.forEach(function (p) { if (SYN.test(p.key || '')) o.push(p); }); }); return o; }
  function synDothike() { var L = synPedia(); if (!L.length) return null; return L.some(function (p) { return timiOrati(p.key) === 'ναι'; }); }
  function synAparaititi() { return synPedia().some(function (p) { return p.ypoxreotiko === true; }); }   /* διανυκτέρευση: χωρίς το τσεκ δεν φεύγει η δήλωση (Α.Σ. 23/12/2026) */
  function xorisSyn(p) { return p.eidiki === true && !SYN.test(p.key) && synDothike() === false && !synAparaititi(); }
  function dilothike(kat) { return (KAT[kat] || []).some(function (k) { return timiOrati(k) === 'Ναι'; }); }
  /* Οι εξαιρέσεις φαίνονται μόνο με συγκατάθεση και μόνο για όσα δήλωσε· η γραμμή 16–17 μόνο με συγκατάθεση. */
  function fainetaiSyn(p) {
    if (p.key === 'syn_ygeia_exair') return synDothike() === true && Object.keys(KAT).some(dilothike);
    return !/^syn_ygeia_16/.test(p.key || '') || synDothike() === true;
  }
  function fainetaiPedio(p) { return fainetai(p.an) && fainetaiSyn(p); }
  function orato(s, p) { return fainetai(s.an) && fainetaiPedio(p) && !xorisSyn(p); }
  function epomeni(apo, vima) { for (var i = apo + vima; i >= 0 && i < F.selides.length; i += vima) if (fainetai(F.selides[i].an)) return i; return -1; }
  function seira() { return F.selides.filter(function (s) { return fainetai(s.an); }); }
  var TYPOI = ['keimeno', 'email', 'tilefono', 'keimeno_makry', 'epilogi', 'klimaka', 'apodoxi', 'imerominia', 'arithmos', 'nai_oxi', 'polles'];
  /* Πεδίο που αυτή η σελίδα δεν ξέρει να ζωγραφίσει → καμία υποβολή (όχι φόρμα που λείπει κάτι χωρίς να το λέει). */
  function xeroOla() { return F.selides.every(function (s) { return s.pedia.every(function (p) { return !p.omada && TYPOI.indexOf(p.typos) >= 0; }); }); }
  function euro(n) { return Number(n).toFixed(2).replace('.', ',') + ' €'; }

  function pedio(p) {
    var id = 'p_' + p.key, box = el('div', { cls: 'f-pedio', 'data-key': p.key }), inp;
    var lab = el('label', { for: id, text: p.label + (p.ypoxreotiko ? ' *' : '') });
    var lep = p.typos === 'nai_oxi' && p.leptomeries ? el('div', { cls: 'f-lepto' }) : null;
    if (p.kodikos) box.classList.add('f-synkatathesi');
    function set(v) {
      times[p.key] = v;
      if (box.classList.contains('f-exei-lathos')) {   /* το λάθος σβήνει μόλις διορθωθεί */
        var m = lathos(p); box.querySelector('.f-lathos').textContent = m; box.classList.toggle('f-exei-lathos', !!m);
      }
      ananeosi();
    }
    if (p.typos === 'keimeno' || p.typos === 'email' || p.typos === 'tilefono') {
      inp = el('input', { id: id, type: p.typos === 'email' ? 'email' : p.typos === 'tilefono' ? 'tel' : 'text',
        maxlength: p.max || 200, autocomplete: 'off' });
      inp.value = times[p.key] || '';
      inp.addEventListener('input', function () { set(inp.value); });
      box.appendChild(lab); box.appendChild(inp);
      if (p.typos === 'email' && p.epivevaiosi) {   /* email δύο φορές: ίδιος κανόνας με τον σέρβερ (orismos.ts · epivevaiosi) */
        var id2 = id + '__2', k2 = p.key + '__2';
        var inp2 = el('input', { id: id2, type: 'email', maxlength: p.max || 200, autocomplete: 'off' });
        inp2.value = times[k2] || '';
        inp2.addEventListener('input', function () { times[k2] = inp2.value; set(times[p.key]); });
        /* 14/12 (Α.Σ. + CDPS-76/6/23 ΑΝΑΘΕΩΡΗΣΗ): το δεύτερο email ΠΛΗΚΤΡΟΛΟΓΕΙΤΑΙ — χωρίς επικόλληση, σύρσιμο ή αυτόματη
           συμπλήρωση· αλλιώς ένα λάθος αντιγράφεται και στα δύο και το αντίγραφο της δήλωσης φεύγει σε λάθος διεύθυνση. */
        ['paste', 'drop'].forEach(function (ev) { inp2.addEventListener(ev, function (e) { e.preventDefault(); }); });
        inp2.setAttribute('autocomplete', 'off'); inp2.setAttribute('data-1p-ignore', ''); inp2.setAttribute('data-lpignore', 'true');
        var hint2 = el('span', { id: id2 + '-hint', text: 'Γράψτε το ξανά με το χέρι (χωρίς επικόλληση), για να είμαστε σίγουροι ότι το αντίγραφο της δήλωσης θα φτάσει σε εσάς.' });
        hint2.className = 'f-voithima'; inp2.setAttribute('aria-describedby', id2 + '-hint');
        box.appendChild(el('label', { for: id2, text: 'Ξαναγράψτε το email για επιβεβαίωση' + (p.ypoxreotiko ? ' *' : '') }));
        box.appendChild(inp2); box.appendChild(hint2);
      }
    } else if (p.typos === 'keimeno_makry') {
      inp = el('textarea', { id: id, rows: 4, maxlength: p.max || 1000 });
      inp.value = times[p.key] || '';
      inp.addEventListener('input', function () { set(inp.value); });
      box.appendChild(lab); box.appendChild(inp);
    } else if (p.typos === 'imerominia' || p.typos === 'arithmos') {
      inp = el('input', p.typos === 'arithmos' ? { id: id, type: 'text', inputmode: 'decimal', maxlength: 20, autocomplete: 'off' } : { id: id, type: 'date', autocomplete: 'off' });
      inp.value = times[p.key] || '';
      inp.addEventListener('input', function () { set(inp.value); });
      box.appendChild(lab); box.appendChild(inp);
    } else if (p.typos === 'polles') {
      var fp = el('fieldset', { cls: 'f-epilogi' }, [el('legend', { text: p.label + (p.ypoxreotiko ? ' *' : '') })]);
      (p.epiloges || []).forEach(function (o, n) {
        var ti = timiEpilogis(o), c = el('input', { type: 'checkbox', id: id + '_' + n, value: ti });
        c.checked = (times[p.key] || []).indexOf(ti) >= 0;
        c.addEventListener('change', function () { var a = (times[p.key] || []).filter(function (x) { return x !== ti; }); if (c.checked) a.push(ti); set(a); });
        fp.appendChild(el('span', { cls: 'f-opt' }, [c, el('label', { for: id + '_' + n, text: keimenoEpilogis(o) })]));
      });
      box.appendChild(fp);
    } else if (p.typos === 'epilogi' && (p.epiloges || []).length > 8 && !lep) {   /* 2027-01-05: πολλές επιλογές (π.χ. σχολικές τάξεις) → αναπτυσσόμενη λίστα */
      inp = el('select', { id: id }, [el('option', { value: '', text: 'Διαλέξτε' })].concat((p.epiloges || []).map(function (o) { return el('option', { value: timiEpilogis(o), text: keimenoEpilogis(o) }); })));
      inp.value = times[p.key] || '';
      inp.addEventListener('change', function () { set(inp.value); });
      box.appendChild(lab); box.appendChild(inp);
    } else if (p.typos === 'epilogi' || p.typos === 'klimaka' || p.typos === 'nai_oxi') {
      var opts = p.typos === 'nai_oxi' ? ['Ναι', 'Όχι'] : p.epiloges || [], i;
      if (p.typos === 'klimaka') { opts = []; for (i = p.min || 1; i <= (p.max || 5); i++) opts.push(String(i)); }
      var fs = el('fieldset', { cls: p.typos === 'klimaka' ? 'f-klimaka' : 'f-epilogi' },
        [el('legend', { text: p.label + (p.ypoxreotiko ? ' *' : '') })]);
      opts.forEach(function (o, n) {
        var ti = timiEpilogis(o), r = el('input', { type: 'radio', name: id, id: id + '_' + n, value: ti });
        if (times[p.key] === ti) r.checked = true;
        r.addEventListener('change', function () { set(ti); if (lep) lep.hidden = ti !== p.leptomeries.an; });
        fs.appendChild(el('span', { cls: 'f-opt' }, [r, el('label', { for: id + '_' + n, text: keimenoEpilogis(o) })]));
      });
      if (p.typos === 'klimaka' && p.akra) fs.appendChild(el('div', { cls: 'f-akra' }, [el('span', { text: (p.min || 1) + ' = ' + p.akra[0] }), el('span', { text: (p.max || 5) + ' = ' + p.akra[1] })]));
      box.appendChild(fs);
      if (lep) {
        var tl = el('textarea', { id: id + '__l', rows: 3, maxlength: 1000 }); tl.value = times[p.key + '__l'] || '';
        tl.addEventListener('input', function () { times[p.key + '__l'] = tl.value; set(times[p.key]); });
        lep.appendChild(el('label', { for: id + '__l', text: p.leptomeries.label + ' *' })); lep.appendChild(tl);
        lep.hidden = times[p.key] !== p.leptomeries.an; box.appendChild(lep);
      }
    } else if (p.typos === 'apodoxi') {
      inp = el('input', { id: id, type: 'checkbox' });
      inp.checked = times[p.key] === 'ναι';
      inp.addEventListener('change', function () { set(inp.checked ? 'ναι' : ''); });
      box.appendChild(el('span', { cls: 'f-opt' }, [inp, lab]));
    }
    if (p.voithima) box.appendChild(el('div', { cls: 'f-voithima', text: p.voithima }));
    box.appendChild(el('div', { cls: 'f-lathos', role: 'alert' }));
    return box;
  }

  function timiEpilogis(o) { return typeof o === 'string' ? o : o.timi; }
  function keimenoEpilogis(o) { return typeof o === 'string' ? o : (o.etiketa || o.timi) + (o.poso ? ' (' + euro(o.poso) + ')' : ''); }
  /* Μετά από κάθε αλλαγή: ό,τι εξαρτάται από αυτήν φαίνεται ή κρύβεται χωρίς να ξαναχτιστεί η σελίδα (το πεδίο κρατά την εστίαση). */
  function ananeosi() {
    var S = F.selides[sel]; if (!S) return;
    S.pedia.forEach(function (p) { var b = root.querySelector('[data-key="' + p.key + '"]'); if (!b) return; b.hidden = !fainetaiPedio(p);
      if (p.key === 'syn_ygeia_exair') Array.prototype.forEach.call(b.querySelectorAll('input'), function (c) { var o = !dilothike(c.value); c.parentNode.hidden = o; });
    });
    var sn = root.querySelector('.f-xoris-syn'), ep = root.querySelector('.f-epomeno');
    if (sn && ep) { var x = synDothike() === false && !synAparaititi(); sn.hidden = !x; ep.textContent = ep.getAttribute('data-keimeno') + (x ? ' χωρίς συγκατάθεση' : ''); }
    var t = root.querySelector('.f-selida'); if (t) t.textContent = keimenoSelidas();
    var m = root.querySelector('.f-mpara span'); if (m) m.style.width = pososto() + '%';
  }
  function keimenoSelidas() { var o = seira(); return 'Σελίδα ' + (o.indexOf(F.selides[sel]) + 1) + ' από ' + o.length; }
  function pososto() { var o = seira(); return Math.round(100 * (o.indexOf(F.selides[sel]) + 1) / o.length); }

  /* Ίδιοι κανόνες με τον σέρβερ (forms-submit · elegxos). Ο σέρβερ είναι η αλήθεια. */
  function lathos(p) {
    if (p.typos === 'polles') { var a = times[p.key] || []; return p.ypoxreotiko && !a.length ? 'Διαλέξτε τουλάχιστον ένα.' : p.max && a.length > p.max ? 'Διαλέξτε το πολύ ' + p.max + '.' : ''; }
    var v = String(times[p.key] == null ? '' : times[p.key]).trim();
    if (p.typos === 'nai_oxi' && p.leptomeries && v === p.leptomeries.an && !String(times[p.key + '__l'] || '').trim()) return 'Συμπληρώστε τις λεπτομέρειες.';
    if (p.typos === 'arithmos' && v) { var n = Number(v.replace(',', '.')); if (!isFinite(n) || (p.min != null && n < p.min) || (p.max != null && n > p.max)) return 'Ο αριθμός δεν φαίνεται σωστός.'; }
    if (!v && p.ypoxreotiko && SYN.test(p.key || '')) return 'Σε δράση με διανυκτέρευση χρειαζόμαστε τα στοιχεία υγείας για να φροντίσουμε το παιδί. Αν κάτι σας προβληματίζει, γράψτε μας στο as@76.life.';
    if (!v) return p.ypoxreotiko ? 'Το πεδίο είναι υποχρεωτικό.' : '';
    if ((p.typos === 'keimeno' || p.typos === 'keimeno_makry') && p.min && v.length < p.min) return 'Γράψτε τουλάχιστον ' + p.min + ' χαρακτήρες.';
    if (F.eidos !== 'ekdilosi' && p.typos === 'keimeno' && /^(ait_)?(onoma|epitheto)$/.test(p.key) && /[0-9@\/:<>]|www|[.。][a-z]{2,}/i.test(v.normalize ? v.normalize('NFKC') : v)) return 'Γράψτε μόνο το όνομα, χωρίς αριθμούς ή διευθύνσεις.';   /* KAKO_ONOMA, ίδιος κανόνας με τον σέρβερ */
    if (p.typos === 'email' && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(v)) return 'Το email δεν φαίνεται σωστό.';
    if (p.typos === 'email' && p.epivevaiosi && String(times[p.key + '__2'] == null ? '' : times[p.key + '__2']).trim().toLowerCase() !== v.toLowerCase()) return 'Τα δύο email δεν ταιριάζουν.';
    if (F.eidos === 'anamoni' && p.key === 'dob') { var sm = new Date().toISOString().slice(0, 10); if (v > sm || v <= (Number(sm.slice(0, 4)) - 25) + sm.slice(4)) return 'Η ημερομηνία γέννησης δεν φαίνεται σωστή.'; }
    if (p.typos === 'tilefono' && !/^\+?[\d\s-]{8,20}$/.test(v)) return 'Το τηλέφωνο δεν φαίνεται σωστό.';
    return '';
  }
  function elegxosSelidas() {
    var ok = true, first = null;
    F.selides[sel].pedia.forEach(function (p) {
      var m = fainetaiPedio(p) && !xorisSyn(p) ? lathos(p) : '', box = root.querySelector('[data-key="' + p.key + '"]');
      box.querySelector('.f-lathos').textContent = m;
      box.classList.toggle('f-exei-lathos', !!m);
      if (m) { ok = false; first = first || box; }
    });
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return ok;
  }

  function zografise(minima) {
    root.innerHTML = '';
    if (F.geniki && !F.selides.length) { root.appendChild(el('p', { cls: 'f-fortonei', role: 'status', text: minima || 'Φορτώνει…' })); return; }
    if (!xeroOla()) return kleisto('Η φόρμα δεν μπορεί να ανοίξει εδώ. Γράψτε μας στο as@76.life.');
    var S = F.selides[sel], N = seira().length, teleftaia = epomeni(sel, 1) < 0, enim = null;
    if (N > 1) {
      root.appendChild(el('div', { cls: 'f-mpara', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': N,
        'aria-valuenow': seira().indexOf(S) + 1, 'aria-label': 'Πρόοδος' }, [el('span', { style: 'width:' + pososto() + '%' })]));
      root.appendChild(el('div', { cls: 'f-selida', text: keimenoSelidas() }));
    }
    if (sel === 0 && F.eisagogi) root.appendChild(el('p', { cls: 'f-eisagogi', text: F.eisagogi }));
    root.appendChild(el('h2', { text: S.titlos }));
    S.pedia.forEach(function (p) { root.appendChild(pedio(p)); });
    if (S.pedia.some(function (p) { return SYN.test(p.key || ''); })) root.appendChild(el('div', { cls: 'f-sfalma f-xoris-syn', role: 'status',
      text: 'Χωρίς τη συγκατάθεση, όσα γράψατε εδώ για υγεία και διατροφή δεν θα σταλούν και δεν θα φυλαχτούν. Η δήλωση συμμετοχής θα σταλεί κανονικά και θα σας τηλεφωνήσει ο Αρχηγός Δράσης πριν τη δράση.' }));
    if (teleftaia) {
      if (F.timi && Number(F.timi.vasi) > 0 && times.erxetai !== 'Όχι') root.appendChild(el('p', { cls: 'f-poso', text: 'Κόστος συμμετοχής: ' + euro(F.timi.vasi) }));
      if (F.enimerosi && !v2()) root.appendChild(el('p', { cls: 'f-enimerosi', text: F.enimerosi }));   /* παλιές (v1) φόρμες: όπως ήταν */
      if (v2()) { enim = el('div', { cls: 'f-enimerosi' }); root.appendChild(enim); fortoseKeimeno(enim); }
      /* πεδίο-παγίδα: κρυφό για ανθρώπους */
      var hp = el('div', { cls: 'f-ist', 'aria-hidden': 'true' },
        [el('label', { for: 'istoselida', text: 'Ιστοσελίδα' }), el('input', { id: 'istoselida', type: 'text', tabindex: '-1', autocomplete: 'off' })]);
      root.appendChild(hp);
    }
    if (minima) root.appendChild(el('div', { cls: 'f-sfalma', role: 'alert', text: minima }));
    var nav = el('div', { cls: 'f-nav' });
    if (sel > 0) {
      var piso = el('button', { type: 'button', cls: 'f-piso', text: 'Πίσω' });
      piso.addEventListener('click', function () { sel = Math.max(0, epomeni(sel, -1)); zografise(); window.scrollTo(0, 0); });
      nav.appendChild(piso);
    }
    var b = el('button', { type: 'button', cls: 'f-epomeno', text: teleftaia ? 'Υποβολή' : 'Επόμενο', 'data-keimeno': teleftaia ? 'Υποβολή' : 'Επόμενο' });
    if (v2() && !katharaKeimena()) b.disabled = true;   /* v2 χωρίς κωδικό ή χωρίς φορτωμένο κείμενο ενημέρωσης: ποτέ «Υποβολή» */   /* όχι «Υποβολή» χωρίς τα παγωμένα κείμενα */
    b.addEventListener('click', function () {
      if (!elegxosSelidas()) return;
      var ep = epomeni(sel, 1);   /* ξανά τώρα: η απάντηση αυτής της σελίδας μπορεί να άλλαξε ποιες ακολουθούν */
      if (ep >= 0) { sel = ep; zografise(); window.scrollTo(0, 0); } else if (teleftaia) steile(b); else zografise();
    });
    nav.appendChild(b);
    root.appendChild(nav);
    ananeosi();
  }

  /* Ξαναδημοσιεύτηκε η φόρμα όσο ο γονέας τη συμπλήρωνε (27/11, σημείο ii): οι απαντήσεις ΔΕΝ χάνονται (το «times» μένει),
     παίρνουμε τον νέο ορισμό, λέμε καθαρά τι έγινε και ο γονέας ξαναπατά «Υποβολή» — τώρα με τη νέα έκδοση. */
  var MINIMA_NEA = 'Η φόρμα ενημερώθηκε. Οι απαντήσεις σας διατηρήθηκαν — ελέγξτε τες και πατήστε ξανά «Υποβολή».';
  function neaEkdosi(j) {
    function telos() { sel = 0; while (epomeni(sel, 1) >= 0) sel = epomeni(sel, 1); zografise(MINIMA_NEA); window.scrollTo(0, 0); }
    fetch(API + '?f=' + encodeURIComponent(F.slug) + '&orismos=1' + EKPR + '&' + PERIOXI).then(function (r) { return r.json(); })
      .then(function (d) {
        kratiseOra(d);
        if (d && d.anoikti === false) return kleisto();
        if (!paroOrismo(d) && j.ekdosi != null) F.ekdosi = j.ekdosi;
        telos();
      })
      .catch(function () { if (j.ekdosi != null) F.ekdosi = j.ekdosi; telos(); });
  }

  /* (ε) + CDPS-76/6/16: Φόρμες v2 — δείχνουμε ΜΟΝΟ το παγωμένο κείμενο που ήρθε μέσα στο πακέτο του ορισμού (F.keimena),
     με sha256 που ξαναϋπολόγισε η forms-define. Ο ορισμός κρατά μόνο κωδικούς (enimerosi, oroi)· ελεύθερο κείμενο ή κείμενο
     με άλλον κωδικό δεν εμφανίζεται ποτέ. Χωρίς τα κείμενα που απαιτεί ο ορισμός, δεν υποβάλλεται. */
  function v2() { return F.ekdosi != null || F.orismos === 2; }
  function keimenoToy(kod) {
    var k = F.keimena && F.keimena[kod === F.oroi ? 'oroi' : 'enimerosi'];
    return k && k.kodikos === kod && typeof k.keimeno === 'string' && k.keimeno ? k.keimeno : null;
  }
  function katharaKeimena() { return !!F.enimerosi && !!keimenoToy(F.enimerosi) && (!F.oroi || !!keimenoToy(F.oroi)); }
  /* 1/12: το παγωμένο κείμενο είναι markdown — **έντονα** γίνονται <strong>, ΠΟΤΕ HTML από το κείμενο (μόνο textContent). */
  function grammi(txt) {
    var p = el('p'), m, re = /\*\*([^*]+)\*\*/g, i = 0;
    while ((m = re.exec(txt))) { if (m.index > i) p.appendChild(document.createTextNode(txt.slice(i, m.index))); p.appendChild(el('strong', { text: m[1] })); i = re.lastIndex; }
    if (i < txt.length) p.appendChild(document.createTextNode(txt.slice(i)));
    return p;
  }
  function fortoseKeimeno(box) {
    box.textContent = '';
    if (!katharaKeimena()) {
      box.appendChild(el('div', { cls: 'f-sfalma', role: 'alert', text: 'Δεν φορτώθηκε το κείμενο ενημέρωσης. Ανανεώστε τη σελίδα και δοκιμάστε ξανά.' }));
      return;
    }
    [F.enimerosi, F.oroi].forEach(function (kod) {
      if (!kod) return;
      /* 1/12: ανά γραμμή — «# τίτλος» γίνεται επικεφαλίδα ακόμη κι αν ακολουθεί κείμενο χωρίς κενή γραμμή·
         γραμμή μέσα σε _…_ χάνει τις κάτω παύλες· οι υπόλοιπες γραμμές του ίδιου μπλοκ μένουν μία παράγραφος. */
      /* 1/12 (Α.Σ.): ο αναγνώστης βλέπει ΜΟΝΟ το σώμα της ενημέρωσης — όχι τη γραμμή «# ΚΩΔΙΚΟΣ vΧ.Υ», όχι τη γραμμή
         ταυτότητας «_… παγωμένο κείμενο …_», όχι την προδιαγραφή «**Τετραγωνάκι(α)** …» (είναι για όσους χτίζουν τη φόρμα:
         τα τικ τα δείχνει ήδη η φόρμα). Το αρχείο μένει αυτούσιο· αλλάζει μόνο τι εμφανίζεται. */
      var kath = [], stamata = false;
      keimenoToy(kod).split('\n').forEach(function (l) {
        if (stamata) return;
        var t = l.replace(/^\s+|\s+$/g, '');
        if (/^\*\*Τετραγωνάκι/.test(t)) { stamata = true; return; }
        if (/^#+\s*(ENIM|OROI|SYN)-\S*\s+v\d+\.\d+$/.test(t)) return;
        if (/^_.*παγωμένο κείμενο.*_$/.test(t)) return;
        kath.push(l);
      });
      kath.join('\n').replace(/^\s+/, '').split(/\n{2,}/).forEach(function (blk) {
        var par = [];
        function klise() { if (par.length) { box.appendChild(grammi(par.join(' '))); par = []; } }
        blk.split('\n').forEach(function (l) {
          l = l.replace(/^\s+|\s+$/g, ''); if (!l) return;
          if (/^#/.test(l)) { klise(); box.appendChild(el('h3', { text: l.replace(/^#+\s*/, '').replace(/\*\*/g, '') })); }
          else par.push(l.replace(/^_(.*)_$/, '$1'));
        });
        klise();
      });
    });
  }

  function steile(b) {
    if (stelnei) return;
    if (v2() && !katharaKeimena()) return;
    stelnei = true; b.disabled = true; b.textContent = 'Αποστολή…';
    var ap = {}, hp = document.getElementById('istoselida');
    F.selides.forEach(function (s) { s.pedia.forEach(function (p) {
      if (!orato(s, p)) return;
      if (p.typos === 'polles') { var po = (times[p.key] || []).filter(function (x) { return p.key !== 'syn_ygeia_exair' || dilothike(x); }); if (po.length) ap[p.key] = po; return; }
      if (p.leptomeries && times[p.key] === p.leptomeries.an) ap[p.key + '__l'] = String(times[p.key + '__l'] || '').trim();
      var v = String(times[p.key] == null ? '' : times[p.key]).trim(); if (v) ap[p.key] = v;
      if (p.epivevaiosi && times[p.key + '__2']) ap[p.key + '__2'] = String(times[p.key + '__2']).trim(); }); });
    fetch(API + '?' + PERIOXI, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign(F.ekdosi != null ? { forma: F.slug, ekdosi: F.ekdosi, apantiseis: ap, istoselida: hp ? hp.value : '', _kleidi: KLEIDI }
        : { forma: F.slug, apantiseis: ap, istoselida: hp ? hp.value : '' }, ORA ? { ora: ORA } : {}, F.ekdosi != null ? PROS : {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        stelnei = false;
        if (x.j && x.j.ok) {
          /* η φόρμα ΚΡΥΒΕΤΑΙ: να μην υποβληθεί δεύτερη φορά */
          root.innerHTML = '';
          root.appendChild(el('div', { cls: 'f-efxaristo', role: 'status', text: F.efxaristo || 'Σας ευχαριστούμε. Η υποβολή σας καταχωρίστηκε.' }));
          if (typeof x.j.arithmos === 'string' && x.j.arithmos) root.appendChild(el('p', { cls: 'f-arithmos', text: 'Αριθμός δήλωσης: ' + x.j.arithmos }));
          window.scrollTo(0, 0);
        } else if (x.j && x.j.kleisti) kleisto(x.j.syndesmos ? x.j.error : null);
        else if (x.j && x.j.nea_ekdosi) neaEkdosi(x.j);
        else zografise((x.j && x.j.error) || 'Η υποβολή δεν ολοκληρώθηκε. Δοκιμάστε ξανά σε λίγο.');
      })
      .catch(function () { stelnei = false; zografise('Δεν υπάρχει σύνδεση. Τα στοιχεία σας δεν χάθηκαν· δοκιμάστε ξανά.'); });
  }

  zografise();
  /* Έκλεισε στο μεταξύ; Ρωτάμε τον σέρβερ (δεν στέλνεται κανένα στοιχείο). */
  /* v2: φέρνουμε και τον ορισμό με τα παγωμένα κείμενα — χωρίς αυτά η «Υποβολή» μένει κλειδωμένη. */
  fetch(API + '?f=' + encodeURIComponent(F.slug) + (v2() ? '&orismos=1' : '') + EKPR + '&' + PERIOXI).then(function (r) { return r.json(); })
    .then(function (j) {
      kratiseOra(j);
      if (j && j.anoikti === false) return kleisto();
      if (v2() && paroOrismo(j)) { if (sel > F.selides.length - 1) sel = 0; zografise(); }
      else if (F.geniki) zografise('Η φόρμα δεν φορτώθηκε. Ανανεώστε τη σελίδα.');
    }).catch(function () { if (F.geniki && !F.selides.length) zografise('Δεν υπάρχει σύνδεση. Ανανεώστε τη σελίδα.'); });
})();
