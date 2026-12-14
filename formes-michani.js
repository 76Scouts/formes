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
    F.selides = d.orismos.selides; F.ekdosi = d.ekdosi; F.enimerosi = d.orismos.enimerosi; F.oroi = d.orismos.oroi;
    F.keimena = d.keimena || d.orismos.keimena;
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
  if (F.kleisti) return kleisto();

  function pedio(p) {
    var id = 'p_' + p.key, box = el('div', { cls: 'f-pedio', 'data-key': p.key }), inp;
    var lab = el('label', { for: id, text: p.label + (p.ypoxreotiko ? ' *' : '') });
    function set(v) {
      times[p.key] = v;
      if (box.classList.contains('f-exei-lathos')) {   /* το λάθος σβήνει μόλις διορθωθεί */
        var m = lathos(p); box.querySelector('.f-lathos').textContent = m; box.classList.toggle('f-exei-lathos', !!m);
      }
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
    } else if (p.typos === 'epilogi' || p.typos === 'klimaka') {
      var opts = p.epiloges || [], i;
      if (p.typos === 'klimaka') { opts = []; for (i = p.min || 1; i <= (p.max || 5); i++) opts.push(String(i)); }
      var fs = el('fieldset', { cls: p.typos === 'klimaka' ? 'f-klimaka' : 'f-epilogi' },
        [el('legend', { text: p.label + (p.ypoxreotiko ? ' *' : '') })]);
      opts.forEach(function (o, n) {
        var r = el('input', { type: 'radio', name: id, id: id + '_' + n, value: o });
        if (times[p.key] === o) r.checked = true;
        r.addEventListener('change', function () { set(o); });
        fs.appendChild(el('span', { cls: 'f-opt' }, [r, el('label', { for: id + '_' + n, text: o })]));
      });
      if (p.typos === 'klimaka' && p.akra) fs.appendChild(el('div', { cls: 'f-akra' }, [el('span', { text: (p.min || 1) + ' = ' + p.akra[0] }), el('span', { text: (p.max || 5) + ' = ' + p.akra[1] })]));
      box.appendChild(fs);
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

  /* Ίδιοι κανόνες με τον σέρβερ (forms-submit · elegxos). Ο σέρβερ είναι η αλήθεια. */
  function lathos(p) {
    var v = String(times[p.key] == null ? '' : times[p.key]).trim();
    if (!v) return p.ypoxreotiko ? 'Το πεδίο είναι υποχρεωτικό.' : '';
    if ((p.typos === 'keimeno' || p.typos === 'keimeno_makry') && p.min && v.length < p.min) return 'Γράψτε τουλάχιστον ' + p.min + ' χαρακτήρες.';
    if (p.typos === 'email' && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(v)) return 'Το email δεν φαίνεται σωστό.';
    if (p.typos === 'email' && p.epivevaiosi && String(times[p.key + '__2'] == null ? '' : times[p.key + '__2']).trim().toLowerCase() !== v.toLowerCase()) return 'Τα δύο email δεν ταιριάζουν.';
    if (p.typos === 'tilefono' && !/^\+?[\d\s-]{8,20}$/.test(v)) return 'Το τηλέφωνο δεν φαίνεται σωστό.';
    return '';
  }
  function elegxosSelidas() {
    var ok = true, first = null;
    F.selides[sel].pedia.forEach(function (p) {
      var m = lathos(p), box = root.querySelector('[data-key="' + p.key + '"]');
      box.querySelector('.f-lathos').textContent = m;
      box.classList.toggle('f-exei-lathos', !!m);
      if (m) { ok = false; first = first || box; }
    });
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return ok;
  }

  function zografise(minima) {
    root.innerHTML = '';
    var S = F.selides[sel], N = F.selides.length, enim = null;
    if (N > 1) {
      root.appendChild(el('div', { cls: 'f-mpara', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': N,
        'aria-valuenow': sel + 1 }, [el('span', { style: 'width:' + Math.round(100 * (sel + 1) / N) + '%' })]));
      root.appendChild(el('div', { cls: 'f-selida', text: 'Σελίδα ' + (sel + 1) + ' από ' + N }));
    }
    if (sel === 0 && F.eisagogi) root.appendChild(el('p', { cls: 'f-eisagogi', text: F.eisagogi }));
    root.appendChild(el('h2', { text: S.titlos }));
    S.pedia.forEach(function (p) { root.appendChild(pedio(p)); });
    if (sel === N - 1) {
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
      piso.addEventListener('click', function () { sel--; zografise(); window.scrollTo(0, 0); });
      nav.appendChild(piso);
    }
    var b = el('button', { type: 'button', cls: 'f-epomeno', text: sel === N - 1 ? 'Υποβολή' : 'Επόμενο' });
    if (v2() && !katharaKeimena()) b.disabled = true;   /* v2 χωρίς κωδικό ή χωρίς φορτωμένο κείμενο ενημέρωσης: ποτέ «Υποβολή» */   /* όχι «Υποβολή» χωρίς τα παγωμένα κείμενα */
    b.addEventListener('click', function () {
      if (!elegxosSelidas()) return;
      if (sel < N - 1) { sel++; zografise(); window.scrollTo(0, 0); } else steile(b);
    });
    nav.appendChild(b);
    root.appendChild(nav);
  }

  /* Ξαναδημοσιεύτηκε η φόρμα όσο ο γονέας τη συμπλήρωνε (27/11, σημείο ii): οι απαντήσεις ΔΕΝ χάνονται (το «times» μένει),
     παίρνουμε τον νέο ορισμό, λέμε καθαρά τι έγινε και ο γονέας ξαναπατά «Υποβολή» — τώρα με τη νέα έκδοση. */
  var MINIMA_NEA = 'Η φόρμα ενημερώθηκε. Οι απαντήσεις σας διατηρήθηκαν — ελέγξτε τες και πατήστε ξανά «Υποβολή».';
  function neaEkdosi(j) {
    function telos() { sel = F.selides.length - 1; zografise(MINIMA_NEA); window.scrollTo(0, 0); }
    fetch(API + '?f=' + encodeURIComponent(F.slug) + '&orismos=1&' + PERIOXI).then(function (r) { return r.json(); })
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
      var v = String(times[p.key] == null ? '' : times[p.key]).trim(); if (v) ap[p.key] = v;
      if (p.epivevaiosi && times[p.key + '__2']) ap[p.key + '__2'] = String(times[p.key + '__2']).trim(); }); });
    fetch(API + '?' + PERIOXI, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign(F.ekdosi != null ? { forma: F.slug, ekdosi: F.ekdosi, apantiseis: ap, istoselida: hp ? hp.value : '', _kleidi: KLEIDI }
        : { forma: F.slug, apantiseis: ap, istoselida: hp ? hp.value : '' }, ORA ? { ora: ORA } : {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        stelnei = false;
        if (x.j && x.j.ok) {
          /* η φόρμα ΚΡΥΒΕΤΑΙ: να μην υποβληθεί δεύτερη φορά */
          root.innerHTML = '';
          root.appendChild(el('div', { cls: 'f-efxaristo', role: 'status', text: F.efxaristo || 'Σας ευχαριστούμε. Η υποβολή σας καταχωρίστηκε.' }));
          if (typeof x.j.arithmos === 'string' && x.j.arithmos) root.appendChild(el('p', { cls: 'f-arithmos', text: 'Αριθμός δήλωσης: ' + x.j.arithmos }));
          window.scrollTo(0, 0);
        } else if (x.j && x.j.kleisti) kleisto();
        else if (x.j && x.j.nea_ekdosi) neaEkdosi(x.j);
        else zografise((x.j && x.j.error) || 'Η υποβολή δεν ολοκληρώθηκε. Δοκιμάστε ξανά σε λίγο.');
      })
      .catch(function () { stelnei = false; zografise('Δεν υπάρχει σύνδεση. Τα στοιχεία σας δεν χάθηκαν· δοκιμάστε ξανά.'); });
  }

  zografise();
  /* Έκλεισε στο μεταξύ; Ρωτάμε τον σέρβερ (δεν στέλνεται κανένα στοιχείο). */
  /* v2: φέρνουμε και τον ορισμό με τα παγωμένα κείμενα — χωρίς αυτά η «Υποβολή» μένει κλειδωμένη. */
  fetch(API + '?f=' + encodeURIComponent(F.slug) + (v2() ? '&orismos=1' : '') + '&' + PERIOXI).then(function (r) { return r.json(); })
    .then(function (j) {
      kratiseOra(j);
      if (j && j.anoikti === false) return kleisto();
      if (v2() && paroOrismo(j)) { if (sel > F.selides.length - 1) sel = 0; zografise(); }
    }).catch(function () {});
})();
