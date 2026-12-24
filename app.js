// Mon suivi santé pour iPhone : affiche le fichier « Pour iPhone.json » préparé par le programme du PC.
// Le PC dépose ce fichier en ligne, chiffré. L'application le reprend à chaque ouverture et le déchiffre ici, avec le code de liaison.
// Rien n'est envoyé depuis ce téléphone, sauf les scans pour le PC (chiffrés ici, avec le code de liaison) et les dates d'immunoglobuline vers Google Agenda, à la demande. Cet agenda est relu à l'ouverture. Rien n'est recalculé, sauf le choix du jour affiché.
'use strict';
const CLE = 'suivi-sante', LIEN = 'suivi-liaison';
const DEPOT = 'https://raw.githubusercontent.com/babco42/carnet-donnees/main/', SOURCE = DEPOT + 'donnees.txt';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const $ = id => document.getElementById(id);
let D = null, page = 'jour', avis = '';

// --- Couleur principale : seule la teinte change. Chaque nuance garde sa clarté d'origine, donc les textes restent aussi lisibles qu'en vert ---
const TEINTE = 'suivi-couleur', VERTS = 'EEF8F5 183330 4B6863 14705F C4DED7 D3E4DF A9C4BD F3F5F5 E3E8E7 9FB3AE 0F5749 4A9484 1B7564 126454 0B4338 347568 105A4C DEE5E3 0A3B32 7FA79D 6B857F CDE5DE'.split(' ');
const TEINTES = { vert: ['Vert'], canard: ['Bleu canard', 193, 1.15], bleu: ['Bleu', 215, 1], violet: ['Violet', 266, .75], prune: ['Prune', 322, .75], ardoise: ['Ardoise', 212, .32] };
const clarte = c => { const [r, v, b] = c.map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * v + .0722 * b; };
function nuance(hex, t, force) {
  const c = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)), M = Math.max(...c) / 255, m = Math.min(...c) / 255, l0 = (M + m) / 2, s = M === m ? 0 : Math.min(1, force * (M - m) / (1 - Math.abs(2 * l0 - 1))), but = clarte(c);
  const teinter = l => { const a = s * Math.min(l, 1 - l); return [0, 8, 4].map(n => { const k = (n + t / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }); };
  let bas = 0, haut = 1; for (let i = 0; i < 16; i++) { const l = (bas + haut) / 2; if (clarte(teinter(l)) < but) bas = l; else haut = l; }
  return 'rgb(' + teinter((bas + haut) / 2).join(',') + ')';
}
// En mode sombre (réglage de l'iPhone), chaque nuance de la première liste devient celle de la seconde, au même rang.
const NUITS = '0F1A18 E6F1EE A3BDB7 24806D 2C423D 2C423D 46615A 2A3B37 22322E 0A1210 0F5749 4A9484 1B7564 126454 0B4338 1D4A40 0E332B DEE5E3 06201B 5F827A 8DA8A1 1C302C'.split(' ');
const nuit = matchMedia('(prefers-color-scheme: dark)'); nuit.addEventListener('change', () => colorer());
const nuanceDe = (id, hex) => TEINTES[id][1] === undefined ? '#' + hex : nuance(hex, TEINTES[id][1], TEINTES[id][2]);
let teinte = 'vert'; try { const t = localStorage.getItem(TEINTE); if (Object.hasOwn(TEINTES, t)) teinte = t; } catch (e) {}
function colorer() {
  const pose = (n, h) => document.documentElement.style.setProperty('--' + n, nuanceDe(teinte, h));
  VERTS.forEach((h, i) => pose('c' + h, nuit.matches ? NUITS[i] : h)); pose('fond', nuit.matches ? '162521' : 'FFFFFF'); pose('haut', nuit.matches ? '32453F' : 'FFFFFF');
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = nuanceDe(teinte, nuit.matches ? NUITS[0] : 'EEF8F5');
}
colorer();

// --- Construction de la page : les textes du fichier sont toujours posés comme du texte, jamais comme du code ---
function E(nom, classe, ...enfants) {
  const e = document.createElement(nom); if (classe) e.className = classe;
  for (const x of enfants.flat()) if (x !== null && x !== undefined && x !== '' && x !== false) e.append(x);
  return e;
}
const P = (t, c) => t ? E('p', c, t) : null;
const S = (c, ...x) => E('section', c, ...x);
const bouton = (t, c, f) => { const b = E('button', 'b ' + c, t); b.type = 'button'; b.onclick = f; return b; };

// --- Dates ---
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const date = s => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j); };
const dit = (d, o) => d.toLocaleDateString('fr-FR', o).replace(/(^|\s)1(?=\s[a-zéû])/, '$11er');
const long = s => { const t = dit(date(s), { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1); };
const court = s => dit(date(s), { day: 'numeric', month: 'long', year: 'numeric' });
const ecart = (a, b) => Math.round((date(b) - date(a)) / 864e5);

const heure = h => (h || '').replace(':', 'h').replace(/^0(\d)/, '$1');
const dans = s => { const n = ecart(iso(new Date()), s); return n < 0 ? '' : n === 0 ? 'Aujourd\'hui' : n === 1 ? 'Demain' : 'dans ' + n + ' jours'; };
const quand = s => { const t = dans(s); return /^[AD]/.test(t) ? [P(t, 'proche'), P(court(s), 'd')] : P(court(s) + (t ? ', ' + t : ''), 'd'); };

// --- Notes personnelles : elles restent dans ce téléphone ---
const NOTES = 'suivi-notes', COCHES = 'suivi-pharmacie';
const relire = (k, x) => { try { return Object.assign(x, JSON.parse(localStorage.getItem(k))); } catch (e) { return x; } };
const ecrire = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); return true; } catch (e) { return false; } };
let notes = relire(NOTES, { fiche: '', questions: {}, ig: [] });
const occupe = () => !!document.activeElement && (document.activeElement.tagName === 'TEXTAREA' || document.activeElement.matches('input.date'));   // ne pas redessiner la page pendant une saisie
let rang = 0;
function champ(titre, valeur, exemple, garde) {
  const t = E('textarea', 'note'), l = E('label', '', titre), info = E('p', 'd'); t.id = l.htmlFor = 'note' + ++rang; t.rows = 3; t.value = valeur; t.placeholder = exemple;
  t.oninput = () => { garde(t.value); info.textContent = ecrire(NOTES, notes) ? '' : 'Ce téléphone refuse de garder ce texte.'; }; return [l, t, info];
}
const cleRdv = r => r.date + '|' + (r.medecin || r.objet || '');
function questions(r) {
  const k = cleRdv(r), zone = E('div', 'notes'), poser = () => zone.replaceChildren(...champ('Mes questions', notes.questions[k] ? notes.questions[k].texte : '', 'Ce que je veux demander ou signaler', v => { if (v.trim()) notes.questions[k] = { texte: v, titre: (r.medecin || r.objet) + ', ' + court(r.date) }; else delete notes.questions[k]; }));
  if (notes.questions[k]) poser(); else zone.append(bouton('Noter mes questions', '', () => { poser(); zone.querySelector('textarea').focus(); }));
  return zone;
}
// Questions d'un rendez-vous passé, déplacé ou supprimé : rien ne se perd sans l'accord de l'utilisateur.
function anciennes() {
  const l = Object.keys(notes.questions).filter(k => !rdvAVenir().some(r => cleRdv(r) === k)); if (!l.length) return null;
  return S('', E('h2', '', 'Questions d\'autres rendez-vous'), P('Rendez-vous passés ou déplacés.', 'd'), l.map(k => E('div', 'ligne', E('b', '', notes.questions[k].titre), P(notes.questions[k].texte, 'texte'), bouton('Effacer ces questions', 'r', () => { delete notes.questions[k]; ecrire(NOTES, notes); voir('rdv', true); }))));
}
// Immunoglobuline : une liste de livraisons et d'injections, rangée par date. Ce qui est passé quitte la liste tout seul ; la trace reste dans Google Agenda.
const TYPES = { livraison: 'Livraison du produit', injection: 'Injection' };
const evt = (type, date) => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), type, date });
const ordre = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.type < b.type ? 1 : -1;
if (notes.ig.some(x => !x.type)) { notes.ig = notes.ig.flatMap(x => x.type ? [x] : Object.keys(TYPES).filter(t => x[t]).map(t => evt(t, x[t]))); ecrire(NOTES, notes); }   // ancienne présentation, par paires
const onglets = p => notes.igMasque ? null : E('div', 'onglets', [['rdv', 'Rendez-vous'], ['ig', 'Immunoglobuline']].map(([id, t]) => { const b = E('button', '', t); b.type = 'button'; if (id === p) b.setAttribute('aria-current', 'true'); b.onclick = () => voir(id); return b; }));
const nomMois = m => { const t = dit(date(m + '-01'), { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
let retire = null, igAvis = '', envoi = false;
// Google Agenda sert de liste commune avec le PC. Une date est désignée par son type et son jour.
const cleIg = x => x.type + '|' + x.date, dedans = (l, x) => l.some(y => cleIg(y) === cleIg(x));
// Une date passée n'est oubliée ici qu'une fois arrivée dans Google Agenda.
function purger() {
  const a = iso(new Date()), la = notes.envoye || [], n = notes.ig.length + la.length;
  notes.ig = notes.ig.filter(x => x.date >= a || !dedans(la, x)); notes.envoye = la.filter(x => x.date >= a);
  if (notes.ig.length + notes.envoye.length !== n) ecrire(NOTES, notes);
}
// Ce qui diffère entre cette liste et le dernier état connu de Google Agenda.
function aEnvoyer() {
  const la = notes.envoye || []; return { ajouter: notes.ig.filter(x => !dedans(la, x)).sort(ordre), retirer: la.filter(y => !dedans(notes.ig, y)).sort(ordre) };
}
// Reprend l'agenda sans perdre ce qui a été ajouté ou supprimé ici et pas encore envoyé. Vrai si quelque chose a changé.
function fusionner(agenda) {
  purger(); const { ajouter, retirer } = aEnvoyer(), avant = JSON.stringify([notes.ig.map(cleIg).sort(), (notes.envoye || []).map(cleIg).sort()]);
  const propre = agenda.map(x => notes.ig.find(y => cleIg(y) === cleIg(x)) || evt(x.type, x.date));
  notes.ig = [...propre.filter(x => !dedans(retirer, x)), ...ajouter.filter(x => !dedans(propre, x))]; notes.envoye = propre.map(x => ({ ...x }));
  const change = avant !== JSON.stringify([notes.ig.map(cleIg).sort(), notes.envoye.map(cleIg).sort()]); if (change) { retire = null; ecrire(NOTES, notes); } return change;
}
let luGoogle = 0, lecture = false;
async function lireGoogle() {
  if (!notes.google || notes.igMasque || envoi || lecture || Date.now() - luGoogle < 60000) return; lecture = true; const debut = luGoogle;
  try {
    const x = await google(notes.google, { lire: true }), a = iso(new Date());
    const l = Array.isArray(x.dates) && x.dates.filter(d => Object.hasOwn(TYPES, d.type) && /^\d{4}-\d\d-\d\d$/.test(d.date) && d.date >= a);
    if (l && !envoi && luGoogle === debut) { luGoogle = Date.now(); if (fusionner(l) && page === 'ig' && !occupe()) voir('ig', true); }   // un envoi entre-temps rend cette lecture périmée
  } catch (e) {}   // sans Internet : la dernière liste connue reste affichée
  lecture = false;
}
const ligneIg = x => TYPES[x.type].toLowerCase() + ', ' + dit(date(x.date), { day: 'numeric', month: 'long' });
function pageIg() {
  purger(); lireGoogle();
  const a = iso(new Date()), redessine = () => { if (!ecrire(NOTES, notes)) igAvis = 'Ce téléphone refuse de garder ces dates.'; voir('ig', true); };
  const liste = [...notes.ig].sort(ordre), venir = liste.filter(x => x.date >= a);
  const carte = x => { const b = E('button', 'croix', '✕'); b.type = 'button'; b.setAttribute('aria-label', 'Supprimer : ' + ligneIg(x)); b.onclick = () => { notes.ig = notes.ig.filter(y => y !== x); retire = x; igAvis = ''; redessine(); };
    return E('div', 'evt ' + x.type, E('div', '', E('b', '', long(x.date)), P(TYPES[x.type]), dans(x.date) && P(dans(x.date).replace(/^d/, 'D'), 'd')), b); };
  const saisie = (t, k) => { const i = E('input', 'date'), l = E('label', '', t); i.type = 'date'; i.id = l.htmlFor = 'ig-' + k; return [i, E('div', '', l, i)]; };
  const [li, lz] = saisie('Livraison', 'livraison'), [ii, iz] = saisie('Injection', 'injection'), info = P(igAvis || ' ', 'orange'); info.setAttribute('role', 'status'); igAvis = '';
  const ajouter = bouton('Ajouter', 'v', () => {
    const n = [['livraison', li.value], ['injection', ii.value]].filter(([t, d]) => d && !notes.ig.some(x => x.type === t && x.date === d)).map(([t, d]) => evt(t, d));
    if (li.value && ii.value && li.value > ii.value) { info.textContent = 'La livraison est après l\'injection. Vérifiez les dates.'; return; }
    if (!n.length) { info.textContent = li.value || ii.value ? 'C\'est déjà dans la liste.' : 'Choisissez au moins une date.'; return; }
    notes.ig.push(...n); retire = null; document.activeElement.blur(); redessine(); });
  const mois = [...new Set(venir.map(x => x.date.slice(0, 7)))];
  const rendre = retire && bouton('Annuler', '', () => { notes.ig.push(retire); retire = null; redessine(); });
  return [onglets('ig'), retire && S('attention', P('Supprimé : ' + ligneIg(retire) + '.'), rendre), agenda(),
    ...(mois.length ? mois.map(m => E('div', 'mois', E('h2', '', nomMois(m)), venir.filter(x => x.date.startsWith(m)).map(carte))) : [P('Aucune date à venir.', 'd')]),
    S('', E('h2', '', 'Ajouter des dates'), E('div', 'deux', lz, iz), info, ajouter), contacts()];
}
// Prestataire (livraison) et intervenant (injection) : saisis dans Réglages, affichés dans Contacts. Ils ne partent pas vers Google.
// 0612345678 devient 06 12 34 56 78, et +33612345678 devient +33 6 12 34 56 78. Un autre numéro étranger reste tel quel.
function numero(t) {
  const n = t.replace(/[^\d+]/g, ''), paires = x => x.replace(/(\d\d)(?=\d)/g, '$1 ');
  if (/^\+33\d/.test(n)) return ('+33 ' + n[3] + ' ' + paires(n.slice(4))).trim();
  return /^0[1-9]\d{0,8}$/.test(n) ? paires(n) : t;
}
const CONTACTS = { livraison: ['presta', 'Prestataire'], injection: ['inter', 'Intervenant'] };
const qui = type => { const c = notes[CONTACTS[type][0]] || {}; return { nom: (c.nom || '').trim(), tel: numero((c.tel || '').trim()) }; };
function contacts() {
  const l = Object.keys(CONTACTS).map(t => ({ role: CONTACTS[t][1], ...qui(t) }));
  if (!l.some(c => c.nom || c.tel)) return S('', E('h2', '', 'Contacts'), P('Prestataire et intervenant pas encore notés.', 'd'), bouton('Les noter dans Réglages', '', () => { voir('pc'); $('presta-nom').scrollIntoView({ block: 'center' }); }));
  return S('', E('h2', '', 'Contacts'), l.filter(c => c.nom || c.tel).map(c => { let a = null; const n = c.tel.replace(/[^\d+]/g, ''); if (n) { a = E('a', 'b appel', 'Appeler'); a.href = 'tel:' + n; a.setAttribute('aria-label', 'Appeler : ' + (c.nom || c.role)); }
    return E('div', 'ligne contact', E('div', '', P(c.role, 'd'), P(c.nom, 'fortexte'), P(c.tel)), a); }));
}
function reglageContacts() {
  const info = E('p', 'orange'); info.setAttribute('role', 'status');
  const saisie = (t, cle, k, type, ex) => { const i = E('input', 'date'), l = E('label', '', t); i.type = type; i.id = l.htmlFor = cle + '-' + k; i.value = k === 'tel' ? qui(cle === 'presta' ? 'livraison' : 'injection').tel : (notes[cle] || {})[k] || ''; i.placeholder = ex; i.maxLength = k === 'nom' ? 80 : 30; i.autocomplete = 'off';
    if (k === 'tel') i.onblur = () => { i.value = numero(i.value.trim()); };
    i.oninput = () => { if (k === 'tel' && i.selectionStart === i.value.length) i.value = numero(i.value); notes[cle] = { ...notes[cle], [k]: i.value }; info.textContent = ecrire(NOTES, notes) ? '' : 'Ce téléphone refuse de garder ce texte.'; }; return [l, i]; };
  const ligne = (cle, role) => { const [a, nom] = saisie(role, cle, 'nom', 'text', 'Nom'), [b, tel] = saisie('Téléphone', cle, 'tel', 'tel', '04 00 00 00 00'); tel.setAttribute('aria-label', 'Téléphone, ' + role);
    return E('div', 'deux saisies', E('div', '', a, nom), E('div', '', b, tel)); };
  return S('petit', E('h2', '', 'Contacts immunoglobuline'), ligne('presta', 'Prestataire'), ligne('inter', 'Intervenant'), info);
}
let agAvis = '', saisiG = '';
function agenda() {
  if (!notes.google) return null; const { ajouter, retirer } = aEnvoyer(); if (!ajouter.length && !retirer.length) return P('Google Agenda est à jour.', 'd');
  return S('attention', E('h2', '', 'Google Agenda'), ajouter.map(x => P('Ajouter : ' + ligneIg(x))), retirer.map(x => P('Retirer : ' + ligneIg(x))), P(agAvis, 'orange'), bouton(envoi ? 'Envoi en cours…' : 'Envoyer dans Google Agenda', 'v', envoyer));
}
async function google(lien, contenu) {
  const rep = await fetch(lien, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(contenu) }), x = await rep.json(); if (!x.ok) throw new Error('refus'); return x;
}
// Seuls partent les changements affichés, et seulement quand l'utilisateur touche le bouton.
async function envoyer() {
  if (envoi) return; envoi = true; agAvis = ''; voir('ig', true); const { ajouter, retirer } = aEnvoyer();
  try { await google(notes.google, { ajouter, retirer }); notes.envoye = [...(notes.envoye || []).filter(y => !dedans(retirer, y)), ...ajouter.map(x => ({ ...x }))]; luGoogle = Date.now(); ecrire(NOTES, notes); }
  catch (e) { agAvis = navigator.onLine ? 'Google Agenda n\'a pas répondu. Rien n\'est perdu, réessayez plus tard.' : 'Pas de connexion Internet. Réessayez plus tard.'; }
  envoi = false; if (page === 'ig' && !occupe()) voir('ig', true);
}
function reglageGoogle() {
  if (notes.google) return S('', E('h2', '', 'Google'), P('Relié. Il sert aux scans pour le PC, chiffrés, et aux dates d\'immunoglobuline.'), bouton('Couper la liaison', 'r', () => { delete notes.google; notes.envoye = []; ecrire(NOTES, notes); voir('pc', true); }));
  const c = E('input', 'date'), l = E('label', '', 'Lien donné par Google'), info = P(' ', 'orange'); c.type = 'text'; c.id = l.htmlFor = 'lien-google'; c.value = saisiG; c.autocomplete = 'off'; c.spellcheck = false; c.setAttribute('autocapitalize', 'none'); c.setAttribute('autocorrect', 'off'); c.placeholder = 'https://script.google.com/…'; c.oninput = () => { saisiG = c.value; }; info.setAttribute('role', 'status');
  return S('', E('h2', '', 'Google'), P('Pour envoyer vos scans au PC, et copier vos dates d\'immunoglobuline dans l\'agenda.'), l, c, info, bouton('Relier à Google', '', async () => {
    const x = c.value.trim(); if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(x)) { info.textContent = 'Ce lien n\'est pas le bon. Il commence par https://script.google.com et finit par /exec.'; return; }
    info.textContent = 'Vérification…'; try { await google(x, { test: true }); } catch (e) { info.textContent = 'Google ne répond pas à ce lien. Vérifiez que l\'accès est réglé sur « Tout le monde ».'; return; }
    notes.google = x; saisiG = ''; ecrire(NOTES, notes); voir('pc', true); envoyerScans(true); }));
}
// Pharmacie : boîtes à cocher au comptoir. Les coches s'effacent le lendemain.
function boites(lignes) {
  let c = relire(COCHES, { jour: '', prises: [] }); if (c.jour !== iso(new Date())) c = { jour: iso(new Date()), prises: [] };
  const est = t => /\s:\s\d+\sboîtes?$/.test(t), total = lignes.filter(est), fin = P(' ', 'd'); fin.setAttribute('role', 'status');
  const bilan = () => { const n = total.filter(t => c.prises.includes(t)).length; fin.textContent = !n ? 'Touchez chaque boîte reçue pour la cocher.' : n < total.length ? n + ' sur ' + total.length : 'Tout est pris. Pensez à le noter sur le PC.'; };
  const rend = lignes.map(t => { if (!est(t)) return P(t); const b = E('button', 'boite', E('i'), E('span', '', t)); b.type = 'button'; b.setAttribute('role', 'checkbox');
    const montre = () => b.setAttribute('aria-checked', c.prises.includes(t)); montre(); b.onclick = () => { c.prises = c.prises.includes(t) ? c.prises.filter(x => x !== t) : [...c.prises, t]; ecrire(COCHES, c); montre(); bilan(); }; return b; });
  bilan(); return total.length ? [...rend, fin] : rend;
}
// Fiche des traitements, dessinée comme une image pour pouvoir l'envoyer ou l'imprimer.
function image() {
  const L = 1240, M = 90, c = E('canvas'), x = c.getContext('2d'); let y = 0;
  const lignes = (t, f) => { x.font = f; const out = []; for (const par of t.split('\n')) { let l = ''; for (const mot of par.split(' ')) { const e = l ? l + ' ' + mot : mot; if (l && x.measureText(e).width > L - 2 * M) { out.push(l); l = mot; } else l = e; } out.push(l); } return out; };
  const texte = (t, taille, gras, couleur, apres) => { const f = (gras ? '600 ' : '') + taille + 'px -apple-system,system-ui,sans-serif'; for (const l of lignes(t, f)) { y += taille * 1.3; x.fillStyle = couleur; x.fillText(l, M, y); } y += apres; };
  const tout = () => { y = 60; texte('Mes traitements', 58, true, '#111', 6); texte('Liste du ' + court(D.cree.slice(0, 10)), 30, false, '#444', 34);
    for (const m of D.meds) { texte(m.nom, 38, true, '#111', 0); texte(m.prise, 32, false, '#333', 24); }
    if (notes.fiche.trim()) { y += 14; texte('À signaler', 38, true, '#111', 4); texte(notes.fiche.trim(), 32, false, '#333', 24); } };
  c.width = L; tout(); c.height = Math.max(1754, y + 80); x.fillStyle = '#fff'; x.fillRect(0, 0, L, c.height); tout();
  const moi = tour; c.toBlob(b => { if (b && moi === tour && page === 'meds') partage = [new File([b], 'Mes traitements ' + D.cree.slice(0, 10) + '.png', { type: 'image/png' })]; }, 'image/png');
}

// --- Fichier ---
function valide(x) { return x && x.format === 1 && x.jours && Object.keys(x.jours).length > 0 && Array.isArray(x.meds) && Array.isArray(x.rdv) && Array.isArray(x.resultats) && typeof x.cree === 'string'; }
function lire() { try { const x = JSON.parse(localStorage.getItem(CLE)); return valide(x) ? x : null; } catch (e) { return null; } }
function garder(x) { try { localStorage.setItem(CLE, JSON.stringify(x)); return true; } catch (e) { return false; } }
async function recevoir(texte, exemple) {
  let x; try { x = JSON.parse(texte.replace(/^\uFEFF/, '')); } catch (e) { x = null; }
  if (!valide(x)) { avis = 'Ce fichier n\'est pas le bon. Choisissez « Pour iPhone.json », préparé par le programme du PC.'; voir('pc'); return; }
  x.exemple = !!exemple; const ok = garder(x); D = x;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  avis = ok ? '' : 'Les données s\'affichent, mais ce téléphone refuse de les garder.'; voir(ok ? 'jour' : 'pc'); recevoirDocs();
}
// --- Mise à jour automatique ---
let code = '', suivi = '', enCours = false, dernier = 0;
try { code = localStorage.getItem(LIEN) || ''; } catch (e) {}
const dechiffrer = async (b64, code) => new TextDecoder().decode(await ouvrir(Uint8Array.from(atob(b64.trim()), c => c.charCodeAt(0)), code));
async function ouvrir(tout, code) {
  const n = tout.length, enc = new TextEncoder();
  if (n < 83 || String.fromCharCode(...tout.slice(0, 3)) !== 'SS1') throw new Error('format');
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const k = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-1', salt: tout.slice(3, 19), iterations: 10000 }, base, 512));
  const sceau = await crypto.subtle.importKey('raw', k.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('HMAC', sceau, tout.slice(n - 32), tout.slice(0, n - 32))) throw new Error('code');
  const aes = await crypto.subtle.importKey('raw', k.slice(0, 32), 'AES-CBC', false, ['decrypt']);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: tout.slice(19, 35) }, aes, tout.slice(35, n - 32)));
}
// Renvoie '' si tout va bien, sinon la raison. Ne remplace jamais des données par d'autres plus anciennes.
async function chercher(c) {
  let rep; try { rep = await fetch(SOURCE + '?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store', credentials: 'omit' }); } catch (e) { return 'Pas de connexion Internet.'; }
  if (rep.status === 404) return 'Le PC n\'a encore rien envoyé.';
  if (!rep.ok) return 'Le service ne répond pas pour le moment.';
  let x; try { x = JSON.parse(await dechiffrer(await rep.text(), c)); } catch (e) { return 'Le code ne correspond pas. Vérifiez celui affiché sur le PC.'; }
  if (!valide(x)) return 'Les données reçues sont illisibles.';
  x.exemple = false;
  if (!D || D.exemple || x.cree >= D.cree && JSON.stringify(x) !== JSON.stringify(D)) { D = x; if (!garder(x)) return 'Les données s\'affichent, mais ce téléphone refuse de les garder.'; return ''; }
  return '';
}
async function miseAJour(force) {
  if (!code || enCours || (!force && Date.now() - dernier < 60000)) return;
  enCours = true; const avant = D; if (page === 'pc' && !occupe()) voir('pc', true);
  const r = await chercher(code); enCours = false; suivi = r; if (!r) dernier = Date.now();
  if (!occupe() && (page === 'pc' || !r && D !== avant && page !== 'lecture')) voir(page, true);
  recevoirDocs();
}
async function relier(saisie) {
  const c = saisie.toUpperCase().split('').filter(x => ALPHABET.includes(x)).join('');
  if (c.length !== 24) { avis = 'Le code compte 24 caractères, et vous en avez saisi ' + c.length + '. Il ne contient ni I, ni O, ni 0, ni 1.'; voir('pc', true); return saisie; }
  avis = 'Liaison en cours…'; voir('pc', true); const r = await chercher(c);
  if (r) { avis = r; voir('pc', true); return saisie; }
  code = c; suivi = ''; dernier = Date.now(); avis = ''; try { localStorage.setItem(LIEN, c); } catch (e) {}
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  voir('pc'); recevoirDocs(); envoyerScans(true); return '';
}
// --- Documents : déchiffrés à l'arrivée et gardés dans ce téléphone, pour les lire sans Internet ---
let presents = new Set(), recus = false, docErreur = '';
const base = nom => new Promise((ok, ko) => { const q = indexedDB.open(nom, 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); });
async function magasin(mode, f, nom = 'suivi-docs') { const b = await base(nom); try { return await new Promise((ok, ko) => { const t = b.transaction('f', mode), q = f(t.objectStore('f')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ko(t.error); }); } finally { b.close(); } }
const fichiers = () => D && D.documents ? D.documents.flatMap(d => d.fichiers) : [];
async function nomEnLigne(id) {
  const enc = new TextEncoder(), k = await crypto.subtle.importKey('raw', enc.encode(code), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return 'd-' + [...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(id)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32) + '.bin';
}
async function telecharger(f) {
  const rep = await fetch(DEPOT + await nomEnLigne(f.id), { credentials: 'omit' }); if (!rep.ok) throw new Error('absent');
  const x = await ouvrir(new Uint8Array(await rep.arrayBuffer()), code); await magasin('readwrite', s => s.put(x.buffer, f.id)); presents.add(f.id); return x.buffer;
}
async function recevoirDocs() {
  if (recus || !D) return; recus = true; docErreur = '';
  try {
    presents = new Set(await magasin('readonly', s => s.getAllKeys())); const voulus = new Set(fichiers().map(f => f.id));
    for (const k of [...presents]) if (!voulus.has(k)) { await magasin('readwrite', s => s.delete(k)); presents.delete(k); }
    if (code) for (const f of fichiers()) if (!presents.has(f.id)) { await telecharger(f); if (page === 'docs') voir('docs', true); }
  } catch (e) { docErreur = 'Certains documents ne sont pas encore arrivés. Ils viendront à la prochaine ouverture avec Internet.'; }
  recus = false; if (page === 'docs') voir('docs', true);
}
const effacerDocs = () => { presents = new Set(); magasin('readwrite', s => s.clear()).catch(() => {}); };

// --- Scans pour le PC : gardés dans ce téléphone, puis déposés chiffrés dans un dossier temporaire de Google Drive. Le PC les prend et vide le dossier ---
const SCANS = 'suivi-scans', LARGEUR = 2400, MAX_PDF = 10 * 1048576, MAX_PAGES = 12;
let scans = [], brouillon = null, scanAvis = '', envoiScans = false, luScans = 0, prepare = false;
const enScans = (mode, f) => magasin(mode, f, SCANS);
const relireScans = async () => { scans = (await enScans('readonly', s => s.getAll())).map(({ pages, ...m }) => ({ ...m, n: pages.length })).sort((a, b) => a.cree < b.cree ? -1 : 1); };
const montrerScans = () => { if (page === 'docs') voir('docs', true); };
const b64 = o => { let t = ''; for (let i = 0; i < o.length; i += 32768) t += String.fromCharCode(...o.subarray(i, i + 32768)); return btoa(t); };
const hexa = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
// L'inverse de « ouvrir » : même format que sur le PC.
async function fermer(clair, code) {
  const enc = new TextEncoder(), sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(16));
  const cle = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const k = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-1', salt: sel, iterations: 10000 }, cle, 512));
  const aes = await crypto.subtle.importKey('raw', k.slice(0, 32), 'AES-CBC', false, ['encrypt']), corps = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, aes, clair));
  const tout = new Uint8Array(35 + corps.length); tout.set(enc.encode('SS1')); tout.set(sel, 3); tout.set(iv, 19); tout.set(corps, 35);
  const sceau = await crypto.subtle.importKey('raw', k.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), h = new Uint8Array(await crypto.subtle.sign('HMAC', sceau, tout));
  const fin = new Uint8Array(tout.length + 32); fin.set(tout); fin.set(h, tout.length); return fin;
}
// Une photo est redressée et réduite : assez nette pour être lue par le PC, assez légère pour partir vite.
async function enPage(f) {
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) { if (f.size > MAX_PDF) throw new Error('Ce PDF est trop lourd (10 Mo au plus).'); return { type: 'application/pdf', octets: await f.arrayBuffer() }; }
  const im = new Image(), u = URL.createObjectURL(f);
  try {
    im.src = u; try { await im.decode(); } catch (e) { throw new Error('Ce fichier n\'est ni une photo ni un PDF lisible.'); }
    const k = Math.min(1, LARGEUR / Math.max(im.naturalWidth, im.naturalHeight)), c = E('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .82)); c.width = c.height = 0; if (!b) throw new Error('Cette photo n\'a pas pu être préparée. Reprenez-la.');
    return { type: 'image/jpeg', octets: await b.arrayBuffer() };
  } finally { URL.revokeObjectURL(u); }
}
// Un seul sélecteur, hors de la page : elle peut être redessinée pendant que l'appareil photo est ouvert.
const viseur = E('input'); viseur.type = 'file'; viseur.id = 'viseur'; viseur.accept = 'image/*,application/pdf'; viseur.multiple = true; viseur.tabIndex = -1; viseur.setAttribute('aria-hidden', 'true'); document.body.append(viseur);
viseur.onchange = async () => {
  const l = [...viseur.files]; viseur.value = ''; if (!l.length || prepare) return; prepare = true; scanAvis = ''; montrerScans(); const pages = brouillon || [];
  try { for (const f of l) { if (pages.length >= MAX_PAGES) throw new Error(MAX_PAGES + ' pages au plus par document.'); pages.push(await enPage(f)); } } catch (e) { scanAvis = e.message; }
  prepare = false; brouillon = pages.length ? pages : null; montrerScans();
};
const viser = () => { if (!prepare) viseur.click(); };
async function garderScan() {
  if (!brouillon || prepare) return; prepare = true; const d = new Date(), cree = iso(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), k = cree + '-' + hexa(4);
  try { await enScans('readwrite', s => s.put({ k, cree, pages: brouillon, etat: 'attente' }, k)); brouillon = null; scanAvis = ''; await relireScans(); }
  catch (e) { scanAvis = 'Ce téléphone refuse de garder ce scan. Libérez un peu de place, puis réessayez.'; }
  prepare = false; montrerScans(); envoyerScans(true);
}
async function envoyerScans(force) {
  if (envoiScans || !scans.length || !code || !notes.google || !navigator.onLine || !force && Date.now() - luScans < 30000) return;
  envoiScans = true; scanAvis = ''; montrerScans(); const c = code, lien = notes.google;
  try {
    const cle = await nomEnLigne('cle des scans');
    for (const m of scans) {
      const x = await enScans('readonly', s => s.get(m.k)); if (!x) continue;
      if (x.nom && x.cle !== cle) { if (x.etat === 'envoye') await google(lien, { effacer: [x.nom] }); x.nom = ''; x.etat = 'attente'; }   // le code a changé : le PC ne pourrait plus lire l'ancien envoi
      if (x.etat === 'envoye') continue;
      if (!x.nom) { x.nom = 's-' + hexa(16); x.cle = cle; await enScans('readwrite', s => s.put(x, m.k)); }   // nom gardé avant l'envoi : un nouvel essai ne fait pas de doublon
      const clair = new TextEncoder().encode(JSON.stringify({ v: 1, cree: x.cree, pages: x.pages.map(p => ({ type: p.type, data: b64(new Uint8Array(p.octets)) })) }));
      await google(lien, { deposer: { nom: x.nom, donnees: b64(await fermer(clair, c)) } });
      x.etat = 'envoye'; await enScans('readwrite', s => s.put(x, m.k)); await relireScans(); montrerScans();
    }
    // Ce qui n'est plus dans le dossier temporaire a été reçu par le PC.
    const la = (await google(lien, { liste: true })).scans; luScans = Date.now();
    if (Array.isArray(la)) for (const m of scans) if (m.etat === 'envoye' && !la.includes(m.nom)) await enScans('readwrite', s => s.delete(m.k));
  } catch (e) { scanAvis = e.message === 'refus' ? 'Google a refusé l\'envoi. Remplacez le petit programme Google par la nouvelle version.' : 'L\'envoi n\'a pas abouti. Vos scans sont gardés, il reprendra à la prochaine ouverture.'; }
  try { await relireScans(); } catch (e) {}
  envoiScans = false; montrerScans();
}
function zoneScans() {
  const alerte = P(scanAvis, 'orange'), bloc = [];
  if (prepare) bloc.push(P('Préparation…', 'd'));
  else if (brouillon) bloc.push(S('attention', E('h2', '', 'Nouveau scan, ' + brouillon.length + (brouillon.length > 1 ? ' pages' : ' page')),
    E('div', 'vues', brouillon.map((p, i) => { if (p.type === 'application/pdf') return E('span', 'vue', 'PDF'); const im = E('img', 'vue'); im.alt = 'Page ' + (i + 1); im.src = URL.createObjectURL(new Blob([p.octets], { type: p.type })); im.onload = () => URL.revokeObjectURL(im.src); return im; })),
    P('Le texte est-il net et entier ?'), alerte, bouton('Garder ce scan', 'v', garderScan), E('div', 'deux', bouton('Ajouter une page', '', viser), bouton('Annuler', 'r', () => { brouillon = null; scanAvis = ''; voir('docs', true); }))));
  else bloc.push(E('div', '', bouton('Scanner un document', 'v', viser), P('Convocation, ordonnance ou autre, pour le PC.', 'd')), scans.length ? null : alerte);
  if (scans.length) bloc.push(S('attention', E('h2', '', scans.length + (scans.length > 1 ? ' scans' : ' scan') + ' en attente du PC'),
    scans.map(m => E('div', 'ligne', E('b', '', 'Scan du ' + dit(date(m.cree.slice(0, 10)), { day: 'numeric', month: 'long' }) + ' à ' + heure(m.cree.slice(11)) + ', ' + m.n + (m.n > 1 ? ' pages' : ' page')), P(m.etat === 'envoye' ? 'Envoyé. Le PC le prendra à l\'ouverture du programme.' : envoiScans ? 'Envoi en cours…' : navigator.onLine ? 'Pas encore envoyé' : 'Attend Internet', 'd'))),
    brouillon ? null : alerte, !code || !notes.google ? P('Gardé ici. Pour l\'envoyer, ouvrez Réglages et reliez ' + (!code ? 'cet iPhone au PC.' : 'Google.'), 'orange') : scans.some(m => m.etat !== 'envoye') && !envoiScans && navigator.onLine ? bouton('Envoyer maintenant', '', () => envoyerScans(true)) : null));
  return bloc;
}
addEventListener('online', () => envoyerScans(true));

// --- Lecture d'un document ---
let doc = null, tour = 0, partage = [];
function charger(src) { return new Promise((ok, ko) => { const s = E('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.append(s); }); }
async function dessiner(zone, info) {
  const moi = ++tour, d = doc, actuel = () => moi === tour && page === 'lecture'; partage = []; let pages = 0;
  try {
    for (const [i, f] of d.fichiers.entries()) {
      const octets = await magasin('readonly', s => s.get(f.id)) || await telecharger(f); if (!actuel()) return;
      const nom = (d.genre === 'ordonnance' ? 'Ordonnance ' : 'Résultats ') + d.date + (d.fichiers.length > 1 ? ' ' + (i + 1) : '') + (f.type === 'application/pdf' ? '.pdf' : '.' + f.type.split('/')[1].replace('jpeg', 'jpg')); partage.push(new File([octets], nom, { type: f.type }));
      if (f.type !== 'application/pdf') { const im = E('img', 'page'); im.alt = nom; im.src = URL.createObjectURL(new Blob([octets], { type: f.type })); im.onload = () => URL.revokeObjectURL(im.src); zone.append(im); pages++; continue; }
      if (!window.pdfjsLib) { await charger('pdf.min.js'); pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js'; }
      const pdf = await pdfjsLib.getDocument({ data: octets.slice(0), isEvalSupported: false }).promise;
      try {
        for (let n = 1; n <= pdf.numPages && n <= 30; n++) {
          const p = await pdf.getPage(n), v = p.getViewport({ scale: 1 }), t = p.getViewport({ scale: (pdf.numPages > 6 ? 1000 : 1500) / v.width }), c = E('canvas', 'page'); c.width = t.width; c.height = t.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', nom + ', page ' + n);
          await p.render({ canvasContext: c.getContext('2d'), viewport: t }).promise; p.cleanup(); if (!actuel()) return; zone.append(c); pages++;
        }
      } finally { pdf.destroy(); }
    }
    if (actuel()) info.textContent = (pages > 1 ? pages + ' pages. ' : '1 page. ') + 'Écartez deux doigts pour agrandir.';
  } catch (e) { if (actuel()) info.textContent = navigator.onLine ? 'Ce document n\'a pas pu être ouvert. Réessayez dans quelques minutes.' : 'Ce document n\'est pas encore dans ce téléphone. Il faut Internet pour le recevoir.'; }
}
async function partager() {
  if (partage.length && navigator.canShare && navigator.canShare({ files: partage })) { try { await navigator.share({ files: partage }); } catch (e) {} return; }
  for (const f of partage) { const a = E('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
}

let saisi = '';   // code en cours de saisie, gardé si la page est redessinée

// Le jour présent, ou null si le fichier ne va pas jusque-là.
function jour() {
  const a = iso(new Date()); if (D.jours[a]) return D.jours[a];
  const l = Object.keys(D.jours).sort(); return D.exemple || a < l[0] ? D.jours[l[0]] : null;
}
const perime = () => S('attention', E('h2', '', 'Données trop anciennes'), P('Elles datent du ' + court(D.cree.slice(0, 10)) + '. ' + (code ? 'Ouvrez Mon suivi santé sur le PC, avec Internet : il enverra les nouvelles.' : 'Rechargez le fichier du PC pour retrouver votre stock et vos dates.')), bouton(code ? 'Vérifier maintenant' : 'Recharger', 'v', () => { voir('pc'); miseAJour(true); }));
const pied = () => P(D.exemple ? 'Exemple avec des données inventées' : 'Données du PC du ' + court(D.cree.slice(0, 10)) + ' à ' + D.cree.slice(11).replace(':', 'h'), 'd');

// --- Pages ---
const vide = () => [S('', E('h2', '', 'Bienvenue'), P('Cette application affiche le suivi préparé par le programme de votre PC. Reliez-la au PC pour commencer.'), bouton('Commencer', 'v', () => voir('pc')))];
// Laboratoire ou prise de sang : pas affiché, car déjà dans Google et dans Analyses. Une consultation au nom d'un médecin reste affichée, même si elle parle de bilan sanguin.
const SANG = /^\s*(prises?\s+de\s+sang|labo(ratoire)?\b|analyses?\s+(de\s+sang|sanguines?)|pr[ée]l[èe]vement)/i;
// Le PC retire « Prise de sang » du titre : il reste une journée entière, sans heure ni lieu.
const labo = r => !r.heure && !r.lieu || /sang|labo|analyse|biolog/i.test(r.genre || '') || [r.genre, r.medecin, r.objet, r.lieu, r.heure ? '' : r.note].some(x => SANG.test(x || '')) || !/\b(dr|docteur|pr|professeur)\b/i.test(r.medecin || '') && /prise\s+de\s+sang|bilan\s+sanguin|\blabo(ratoire)?\b/i.test([r.genre, r.medecin, r.objet].join(' '));
const rdvAVenir = () => D.rdv.filter(r => (r.date >= iso(new Date()) || D.exemple) && !labo(r));
const PARENT = { lecture: 'docs', meds: 'stock', ig: 'rdv' };
// Documents : trois onglets. Une ordonnance mixte est dans les deux premiers.
const DOSSIERS = [['meds', 'Médicaments', 'Ordonnances de médicaments', 'Aucune ordonnance de médicaments.'], ['labo', 'Laboratoire', 'Ordonnances pour le laboratoire', 'Aucune ordonnance pour le laboratoire.'], ['resultats', 'Résultats', 'Comptes rendus d\'analyses', 'Aucun compte rendu d\'analyses.']];
let dossier = DOSSIERS[0];
const classe = d => (d.classe || (d.genre === 'resultat' ? 'resultats' : /prises?\s+de\s+sang|analyse|biolog|\blabo/i.test(d.detail || '') ? 'labo' : 'meds')).split(' ');   // sans classe : données d'un PC pas encore mis à jour
const PAGES = {
  jour: ['Aujourd\'hui', () => long(iso(new Date())), () => {
    const j = jour(); if (!j) return [perime(), ...suivant()];
    const s = j.sang[0];
    return [
      S('fort', P('Pharmacie', 'd'), E('h2', '', j.pharmacie.titre), j.pharmacie.acheter ? boites(j.pharmacie.lignes) : j.pharmacie.lignes.map(t => P(t)), bouton('Voir mon stock', '', () => voir('stock'))),
      S('', P('Prise de sang', 'd'), E('h2', '', s ? s.periode : 'Rien de prévu'), s && [P(s.conseil), P(s.dernier, 'rouge'), P(s.jeun)]),
      ...suivant(),
      j.taches.length ? S('attention', E('h2', '', 'À faire'), j.taches.map(t => E('div', 'ligne', E('p', '', E('span', t.urgent ? 'rouge' : 'orange', t.urgent ? 'Urgent' : 'À prévoir'), ' : ' + t.texte)))) : S('', E('h2', '', 'Rien à faire pour le moment')),
      pied()];
  }],
  stock: ['Mon stock', () => 'Du plus urgent au moins urgent', () => {
    const j = jour(); if (!j) return [perime(), bouton('Ma fiche à montrer', 'v', () => voir('meds'))];
    const med = id => D.meds.find(m => m.id === id) || { nom: '?', prise: '' };
    return [bouton('Ma fiche à montrer', 'v', () => voir('meds')), S('', j.stock.map(s => { const m = med(s.id), n = s.jours; return E('div', 'ligne',
      E('div', 'cote', E('b', '', m.nom), E('span', n !== null && s.connu && n <= 7 ? 'rouge' : '', !s.connu ? 'à compter' : s.siBesoin ? 'si besoin' : n === null ? '' : n + (n > 1 ? ' jours' : ' jour'))),
      P((s.connu ? s.reste + ' ; ' : '') + m.prise, 'd'), s.connu && n !== null && E('div', 'barre', E('i', 'w' + Math.min(10, Math.floor(n / 9))))); })), pied()];
  }],
  meds: ['Mes traitements', () => 'À montrer à un soignant', () => {
    image();
    return [bouton('Retour', '', () => voir('stock')), S('', D.meds.map(m => E('div', 'ligne', E('b', '', m.nom), P(m.prise)))),
      S('attention', champ('À signaler', notes.fiche, 'Nom, allergies, personne à prévenir…', v => { notes.fiche = v; image(); }), P('Ce texte reste dans ce téléphone et s\'ajoute à la fiche envoyée.', 'd')), bouton('Partager ou imprimer', 'v', partager), pied()];
  }],
  sang: ['Prises de sang', () => 'Les 12 prochains mois', () => {
    const j = jour(), l = j ? j.sang : []; const un = (s, c) => S(c, E('h2', '', s.periode), P(s.conseil), P(s.dernier, 'rouge'), P(s.jeun), P('Ordonnances : ' + s.pour.join(', '), 'd'), P(s.analyses.join(' ; '), 'd'));
    return [!j ? perime() : l.length ? un(l[0], 'fort') : S('', E('h2', '', 'Rien de prévu')), ...l.slice(1).map(s => un(s, '')),
      D.resultats.length ? S('', E('h2', '', 'Derniers résultats'), D.resultats.map(r => E('div', 'ligne', E('div', 'cote', E('span', '', r.nom), E('b', r.ecart ? 'rouge' : '', r.valeur + (r.ecart > 0 ? ' ↑' : r.ecart < 0 ? ' ↓' : ''))), P(court(r.date) + (r.reference ? ', référence ' + r.reference : ''), 'd'))), P('En rouge : hors des références du laboratoire. Seul un médecin peut interpréter.', 'd')) : null, pied()];
  }],
  rdv: ['Rendez-vous', () => { const n = rdvAVenir().length; return n ? n + ' à venir' : 'Aucun à venir'; }, () => {
    const lien = (t, h) => { const a = E('a', 'b', t); a.href = h; return a; };
    return [onglets('rdv'), E('div', 'bandes', rdvAVenir().map(r => S('', E('h2', '', long(r.date) + (r.heure ? ', ' + heure(r.heure) : '')), quand(r.date), E('b', '', [r.medecin, r.objet].filter((x, i, t) => x && t.indexOf(x) === i).join(', ')), P(r.lieu), P(r.note, 'd'),
      r.tel || r.lieu ? E('div', 'deux', r.tel && lien('Appeler', 'tel:' + r.tel.replace(/[^\d+]/g, '')), r.lieu && lien('Itinéraire', 'https://maps.apple.com/?daddr=' + encodeURIComponent(r.adresse || r.lieu))) : null, questions(r)))),
      rdvAVenir().length ? null : S('', P('Aucune consultation ni aucun examen à venir. Les prises de sang sont dans Analyses.')), anciennes(), pied()];
  }],
  ig: ['Immunoglobuline', () => { const n = notes.ig.filter(x => x.date >= iso(new Date())).length; return n ? n + ' à venir' : 'Aucune date à venir'; }, pageIg],
  docs: ['Documents', () => dossier[2], () => {
    const l = D.documents || [], manque = fichiers().filter(f => !presents.has(f.id)).length;
    const x = l.filter(d => classe(d).includes(dossier[0])), liste = S('', x.length ? x.map(d => {
      const b = E('button', 'doc', E('span', '', E('b', '', d.genre === 'resultat' ? d.titre + ' du ' + court(d.date) : d.titre), E('span', 'd', d.genre === 'resultat' ? d.detail : court(d.date) + (d.detail ? ', ' + d.detail : '')), d.ancien ? E('span', 'd', 'Plus ancienne, encore valable') : null), E('i', 'fleche'));
      b.type = 'button'; b.onclick = () => { doc = d; voir('lecture'); }; return b; }) : P(dossier[3], 'd'));
    const choix = E('div', 'onglets', DOSSIERS.map(o => { const b = E('button', '', o[1]); b.type = 'button'; if (o === dossier) b.setAttribute('aria-current', 'true'); b.onclick = () => { dossier = o; voir('docs'); }; return b; }));
    if (!l.length) return [...zoneScans(), S('', E('h2', '', 'Aucun document'), P(D.exemple ? 'L\'exemple ne contient pas de document.' : 'Sur le PC, ouvrez Réglages, puis iPhone, et cochez l\'envoi des ordonnances et des comptes rendus.')), pied()];
    return [...zoneScans(), choix, manque && code ? S(docErreur ? 'attention' : '', P(docErreur || (manque > 1 ? manque + ' documents en cours de réception…' : '1 document en cours de réception…'), docErreur ? 'orange' : 'd')) : null,
      liste, P('Les 6 derniers mois, et les ordonnances plus anciennes encore valables.', 'd'), pied()];
  }],
  lecture: [() => doc.genre === 'ordonnance' ? 'Ordonnance' : doc.titre, () => [doc.genre === 'ordonnance' ? doc.titre : doc.detail, court(doc.date)].filter(Boolean).join(', '), () => {
    const zone = E('div', 'pages'), info = P('Ouverture du document…', 'd'); page = 'lecture'; dessiner(zone, info);
    return [bouton('Retour', '', () => voir('docs')), zone, info, bouton('Partager ou imprimer', '', partager)];
  }],
  pc: ['Réglages', () => code ? 'Mise à jour automatique' : 'Recevoir les données du programme', () => {
    const f = E('input'); f.type = 'file'; f.id = 'fichier'; f.onchange = async () => { const x = f.files[0]; f.value = ''; if (!x) return; if (/^image\/|pdf$/.test(x.type)) { avis = 'Ceci est une photo ou un document. Pour l\'envoyer au PC : page Documents, « Scanner un document ».'; voir('pc'); return; } recevoir(await x.text(), false); };
    const l = E('label', 'b', 'Charger le fichier du PC'); l.htmlFor = 'fichier';
    const installe = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    const date = D && !D.exemple ? 'Données du PC du ' + court(D.cree.slice(0, 10)) + ' à ' + D.cree.slice(11).replace(':', 'h') : '';
    const sauf = P('Vos photos, contacts et autres applications ne sont pas touchés.', 'd');
    const effacer = bouton(sur ? (scans.length ? 'Toucher encore : scans en attente perdus' : 'Toucher encore pour confirmer') : 'Effacer les données de cette application', 'r', () => { if (!sur) { sur = true; voir('pc', true); return; } try { localStorage.removeItem(CLE); for (const k of [LIEN, NOTES, COCHES]) localStorage.removeItem(k); } catch (e) {} notes = { fiche: '', questions: {}, ig: [] }; effacerDocs(); brouillon = null; scans = []; enScans('readwrite', s => s.clear()).catch(() => {}); D = null; code = suivi = ''; avis = 'Données de cette application effacées.'; voir('pc'); });
    if (code) return [avis ? S('attention', P(avis, 'orange')) : null,
      S(suivi && !enCours ? 'attention' : 'fort', E('h2', '', enCours ? 'Vérification…' : suivi ? 'Pas de mise à jour' : 'À jour'), P(date), suivi && !enCours ? P(suivi, 'orange') : null, !enCours && !suivi && dernier ? P('Vérifié à ' + new Date(dernier).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')) : null),
      S('petit rien', E('div', '', E('h2', '', 'Rien à faire'), P('Mise à jour à chaque ouverture, avec Internet.')), bouton('Vérifier maintenant', 'mini', () => miseAJour(true))),
      couleurs(), affichage(), notes.igMasque ? null : reglageContacts(), reglageGoogle(), S('', E('h2', '', 'En cas de besoin'), f, l, effacer, sauf)];
    const c = E('input', 'code'); c.type = 'text'; c.id = 'code'; c.value = saisi; c.autocomplete = 'off'; c.spellcheck = false; c.setAttribute('autocapitalize', 'characters'); c.setAttribute('autocorrect', 'off'); c.placeholder = 'XXXX XXXX XXXX XXXX XXXX XXXX'; c.oninput = () => { saisi = c.value; };
    const e = E('label', '', 'Code de liaison'); e.htmlFor = 'code';
    const b = bouton('Relier', 'v', async () => { saisi = await relier(c.value); });
    return [avis ? S('attention', P(avis, 'orange')) : null,
      installe ? null : S('attention', E('h2', '', 'Installez d\'abord l\'icône'), P('Dans Safari : Partager, puis « Sur l\'écran d\'accueil », puis Ajouter. Ouvrez ensuite l\'application par son icône.')),
      S('', E('h2', '', 'Relier cet iPhone au PC'), P('Sur le PC, ouvrez Réglages, puis iPhone. Recopiez ici le code affiché.'), e, c, b),
      S('', E('h2', '', 'Sans liaison'), P(!D ? 'Aucune donnée dans ce téléphone.' : D.exemple ? 'Exemple avec des données inventées.' : date + '.'), f, l,
        !D ? bouton('Essayer avec un exemple', '', async () => { try { recevoir(await (await fetch('exemple.json')).text(), true); } catch (e) { avis = 'L\'exemple n\'a pas pu être lu.'; voir('pc'); } }) : null, D ? effacer : null, D ? sauf : null), couleurs(), affichage(), notes.igMasque ? null : reglageContacts(), reglageGoogle()];
  }]
};
const couleurs = () => S('petit', E('h2', '', 'Couleur : ' + TEINTES[teinte][0].toLowerCase()), E('div', 'teintes', Object.keys(TEINTES).map(id => {
  const i = E('i', '', id === teinte ? '✓' : ''), b = E('button', 'teinte', i); b.setAttribute('aria-label', TEINTES[id][0]); i.style.background = nuanceDe(id, '14705F'); i.setAttribute('aria-hidden', 'true');
  b.type = 'button'; b.setAttribute('aria-pressed', id === teinte); b.onclick = () => { teinte = id; try { localStorage.setItem(TEINTE, id); } catch (e) {} colorer(); voir('pc', true); }; return b; })));
// Fonctions à montrer ou à masquer. Masquer n'efface rien.
function affichage() {
  const c = E('input', 'case'), l = E('label', 'choix', c, E('span', '', 'Afficher Immunoglobuline dans RDV')), info = P(' ', 'd'); c.type = 'checkbox'; c.checked = !notes.igMasque; info.setAttribute('role', 'status');
  const dire = () => { info.textContent = notes.igMasque ? 'Masqué. Vos dates sont conservées.' : 'Masquer n\'efface pas vos dates.'; }; dire();
  c.onchange = () => { notes.igMasque = !c.checked; if (ecrire(NOTES, notes)) dire(); else info.textContent = 'Ce téléphone refuse de garder ce choix.'; };
  return S('petit', E('h2', '', 'Affichage'), l, info);
}
let sur = false;   // effacement : un premier toucher demande confirmation
function suivant() { const r = rdvAVenir()[0]; return [S('', P('Prochain rendez-vous', 'd'), E('h2', '', r ? long(r.date) + (r.heure ? ' à ' + heure(r.heure) : '') : 'Aucun noté'), r && dans(r.date) && P(dans(r.date).replace(/^d/, 'D'), /^[AD]/.test(dans(r.date)) ? 'proche' : 'd'), r && P([r.medecin, r.objet].filter((x, i, t) => x && t.indexOf(x) === i).join(', ')))]; }

// --- Menu ---
const MENU = [['jour', 'Aujourd\'hui', 'M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6'], ['rdv', 'RDV', 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 2v5M16 2v5'], ['sang', 'Analyses', 'M12 3s7 7 7 11.5a7 7 0 0 1-14 0C5 10 12 3 12 3z'], ['docs', 'Documents', 'M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6'], ['stock', 'Stock', 'M5 7h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM8 7V3h8v4M12 11v6M9 14h6'], ['pc', 'Réglages', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M9 14.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5']];
for (const [id, nom, trace] of MENU) {
  const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), t = document.createElementNS(N, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); t.setAttribute('d', trace); s.append(t);
  const b = E('button', '', s, nom); b.type = 'button'; b.dataset.page = id; b.onclick = () => { avis = ''; voir(id); }; $('menu').append(b);
}
function voir(p, garderSur) {
  if (!garderSur) sur = false; page = p; $('page').dataset.page = p; if (p !== 'lecture') { tour++; partage = []; } const [titre, sous, corps] = PAGES[p];
  const pret = D || p === 'pc'; $('titre').textContent = pret ? (typeof titre === 'function' ? titre() : titre) : 'Mon suivi santé'; $('sous').textContent = pret ? sous() : '';
  $('page').replaceChildren(...(pret ? corps() : vide()).filter(Boolean));
  for (const b of $('menu').children) if (b.dataset.page === (PARENT[p] || p)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  if (!garderSur) scrollTo(0, 0);
}
// --- Passer d'une page à l'autre en glissant le doigt ---
let depart = null;
document.addEventListener('touchstart', e => {
  const t = e.touches[0], zoom = window.visualViewport && visualViewport.scale > 1.05;
  depart = e.touches.length === 1 && !zoom && page !== 'lecture' && t.clientX > 24 && t.clientX < innerWidth - 24 && !e.target.closest('input,textarea,nav') ? { x: t.clientX, y: t.clientY, h: Date.now() } : null;
}, { passive: true });
document.addEventListener('touchcancel', () => { depart = null; });
document.addEventListener('touchend', e => {
  if (!depart) return; const t = e.changedTouches[0], dx = t.clientX - depart.x, dy = t.clientY - depart.y, h = Date.now() - depart.h; depart = null;
  if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy) || h > 700) return;
  const p = MENU[MENU.findIndex(m => m[0] === (PARENT[page] || page)) + (dx < 0 ? 1 : -1)]; if (!p) return;
  if (occupe()) document.activeElement.blur(); avis = ''; voir(p[0]); const z = $('page'); z.className = ''; void z.offsetWidth; z.className = dx < 0 ? 'de-droite' : 'de-gauche';
}, { passive: true });

D = lire(); voir('jour'); lireGoogle(); if (code) miseAJour(false); else recevoirDocs();
relireScans().then(() => { montrerScans(); envoyerScans(false); }).catch(() => {});
let vu = iso(new Date());   // au réveil du téléphone, passer au bon jour
document.addEventListener('visibilitychange', () => { const a = iso(new Date()); if (document.hidden) return; if (a !== vu) { vu = a; if (page !== 'lecture' && !occupe()) voir(page, true); } miseAJour(false); lireGoogle(); envoyerScans(false); });
if ('serviceWorker' in navigator) {
  const avait = !!navigator.serviceWorker.controller; let fait = false;   // nouvelle version de l'application : la montrer tout de suite, sauf pendant une saisie
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (avait && !fait && !saisi && !brouillon && !prepare && !occupe()) { fait = true; if (page !== 'lecture') location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
}
