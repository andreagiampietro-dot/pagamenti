// C.S.C. Ray – Incassi dal telefono. Dati solo su questo telefono (localStorage); scambio con il PC tramite file in Google Drive.
'use strict';
const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
const MESI_L = MESI.map(m => m.toLowerCase());
const KEY = 'cscray-tel';
const $ = s => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const euro = n => Number(n || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const dataIt = iso => iso ? iso.split('-').reverse().join('/') : '';
const dataLunga = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d === 1 ? '1°' : d} ${MESI_L[m - 1]} ${y}`; };
const impBreve = n => { const v = Number(n || 0); return Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ','); };
const nome = s => s ? `${s.nome} ${s.cognome}` : '';
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
}
function toast(t, ms = 3000) { const e = $('#toast'); e.textContent = t; e.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => e.style.display = 'none', ms); }

// ---------- stato ----------
let ST = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
ST.ricevute = ST.ricevute || []; ST.anno = ST.anno || new Date().getFullYear();
const salva = () => localStorage.setItem(KEY, JSON.stringify(ST));
const PC = () => ST.pc || null;
const soci = () => (PC() ? PC().soci : []).filter(s => !s.deleted);
const socio = id => soci().find(s => s.id === id);
const mie = a => ST.ricevute.filter(r => r.anno === a);
const daInviare = () => ST.ricevute.filter(r => !ST.ultimoInvio || r.updatedAt > ST.ultimoInvio);
function prossimoNumero(a) {
  const pc = Number(((PC() || {}).ultimiNumeri || {})[a] || 0);
  const tel = Math.max(0, ...mie(a).map(r => r.numero));
  return Math.max(pc, tel) + 1;
}
// ricevute note (PC + telefono) per controllo doppioni
function tutteRicevute(a) {
  const m = new Map(((PC() || {}).ricevute || []).filter(r => r.anno === a).map(r => [r.id, r]));
  mie(a).forEach(r => m.set(r.id, r));
  return [...m.values()];
}

// ---------- viste ----------
let VIEW = 'home';
function render() {
  $('#bAnno').textContent = 'Anno ' + ST.anno;
  const app = $('#app'); app.innerHTML = '';
  app.append(({ home: vHome, nuovo: vNuovo, fatto: vFatto })[VIEW]());
  window.scrollTo(0, 0);
}
$('#bAnno').onclick = () => { const a = prompt('Anno delle ricevute', ST.anno); if (a && /^\d{4}$/.test(a)) { ST.anno = Number(a); salva(); render(); } };

function vHome() {
  const d = h('div', {});
  if (!PC()) {
    d.append(h('div', { class: 'card' }, h('h2', {}, 'Primo avvio'),
      h('p', {}, 'Carica il file degli associati che l\'app del PC mette nella cartella "CSC Ray Sync" di Google Drive (associati_per_telefono.txt).'),
      h('button', { class: 'big', onclick: caricaAssociati }, '📥 Carica associati da Drive')));
    return d;
  }
  const nInv = daInviare().length;
  d.append(h('button', { class: 'big', onclick: () => { VIEW = 'nuovo'; FORM = null; render(); } }, '➕ Nuovo incasso'),
    h('div', { class: 'row' },
      h('button', { class: 'big ' + (nInv ? 'ok' : 'sec'), onclick: inviaDrive }, `📤 Invia a Drive${nInv ? ' (' + nInv + ')' : ''}`),
      h('button', { class: 'big sec', onclick: caricaAssociati }, '🔄 Aggiorna associati')));
  const pc = PC();
  d.append(h('p', { class: 'muted' }, `Associati aggiornati al ${new Date(pc.creato).toLocaleString('it-IT')}. ` +
    (nInv ? `${nInv} incassi da inviare al PC.` : 'Tutto inviato al PC.')));
  const lista = mie(ST.anno).slice().sort((a, b) => b.numero - a.numero);
  const tot = lista.filter(r => !r.annullata).reduce((s, r) => s + Number(r.importo), 0);
  d.append(h('div', { class: 'card' }, h('h2', {}, `Ricevute ${ST.anno} dal telefono – ${euro(tot)}`),
    lista.length ? h('div', { class: 'list' }, lista.map(r => {
      const s = socio(r.socioId), p = socio(r.paganteId);
      return h('div', { class: 'it', onclick: () => dettaglio(r) },
        h('span', { class: 'n' }, `${r.numero}/${r.anno}`),
        h('span', { class: 'd' }, nome(s) || '?', h('small', {}, `${dataIt(r.data)} · ${r.tipo === 'Mensile' ? r.mese : r.tipo} · ${r.modalita}${p && p.id !== s?.id ? ' · paga ' + nome(p) : ''}`)),
        h('span', { class: 'e' }, euro(r.importo), r.annullata ? h('span', { class: 'pill ann' }, 'annullata') : (!ST.ultimoInvio || r.updatedAt > ST.ultimoInvio) ? h('span', { class: 'pill' }, 'da inviare') : null));
    })) : h('p', { class: 'muted' }, 'Nessuna ricevuta ancora.')));
  d.append(h('p', { class: 'muted' }, 'Prossimo numero: ' + prossimoNumero(ST.anno) + '/' + ST.anno + '. Prima di fare ricevute dal PC, invia qui tutto a Drive.'));
  return d;
}

let FORM = null;
function vNuovo() {
  const S = PC().associazione;
  const f = FORM || (FORM = { socioId: '', tipo: 'Mensile', mese: MESI[new Date().getMonth()], importo: '', modalita: 'Contanti', data: oggi(), note: '', q: '' });
  const d = h('div', {});
  const card = h('div', { class: 'card' });
  const lista = h('div', { class: 'soci' });
  const cerca = h('input', { placeholder: 'Cerca associato…', value: f.q, oninput: e => { f.q = e.target.value; disegnaLista(); } });
  const pagate = new Set(tutteRicevute(ST.anno).filter(r => !r.annullata && r.tipo === 'Mensile' && r.mese === f.mese).map(r => r.socioId));
  function disegnaLista() {
    lista.innerHTML = '';
    const q = f.q.trim().toLowerCase();
    soci().filter(s => !q || nome(s).toLowerCase().includes(q) || `${s.cognome} ${s.nome}`.toLowerCase().includes(q))
      .sort((a, b) => (b.attivo - a.attivo) || a.cognome.localeCompare(b.cognome))
      .forEach(s => lista.append(h('div', { class: 's' + (s.id === f.socioId ? ' sel' : ''), onclick: () => { if (f.socioId !== s.id) f.fam = {}; f.socioId = s.id; if (!f.importoManuale) f.importo = importoDefault(); render(); } },
        h('span', {}, `${s.cognome} ${s.nome}`, s.attivo ? '' : h('small', { class: 'muted' }, ' (non attivo)')),
        f.tipo === 'Mensile' && pagate.has(s.id) ? h('span', { class: 'pill' }, f.mese + ' già pagato') : null)));
  }
  const importoDefault = () => { const s = socio(f.socioId); if (f.tipo === 'Iscrizione') return Number(S.quotaIscrizione || 25); return s && s.quotaMensile ? Number(s.quotaMensile) : ''; };
  disegnaLista();
  const chips = (vals, cur, set) => h('div', { class: 'chips' }, vals.map(v => h('button', { class: v === cur ? 'on' : '', onclick: () => { set(v); render(); } }, v)));
  const s = socio(f.socioId);
  const pag = s && s.paganteId ? socio(s.paganteId) : null;
  card.append(h('h2', {}, 'Nuovo incasso'), h('label', {}, 'Associato'), cerca, lista);
  if (s) card.append(h('p', {}, h('b', {}, nome(s)), pag ? ` – ricevuta intestata a ${nome(pag)} (genitore/pagante)` : ''));
  const radice = x => x.paganteId || x.id;
  // famiglia: stesso pagante, oppure stesso cognome e i loro paganti
  const base = s ? soci().filter(x => x.id === s.id || x.cognome.toLowerCase() === s.cognome.toLowerCase()) : [];
  const R = new Set(base.flatMap(x => [x.id, radice(x)]));
  const fam = s ? soci().filter(x => x.id !== s.id && x.attivo && (R.has(x.id) || R.has(radice(x)))) : [];
  if (fam.length) {
    f.fam = f.fam || {};
    card.append(h('label', {}, 'Paga anche per (una ricevuta ciascuno)'), h('div', {}, fam.map(x => h('div', { class: 'row', style: 'align-items:center;margin:4px 0' },
      h('label', { style: 'display:flex;gap:8px;align-items:center;margin:0;font-weight:normal;color:#1b2430;font-size:16px' },
        h('input', { type: 'checkbox', style: 'width:22px;height:22px', checked: x.id in f.fam, onchange: e => { if (e.target.checked) f.fam[x.id] = f.tipo === 'Iscrizione' ? Number(S.quotaIscrizione || 25) : (x.quotaMensile || ''); else delete f.fam[x.id]; render(); } }), nome(x)),
      x.id in f.fam ? h('input', { type: 'number', inputmode: 'decimal', step: '0.01', value: f.fam[x.id], style: 'max-width:110px', oninput: e => f.fam[x.id] = e.target.value }) : h('span')))));
  }
  card.append(h('label', {}, 'Tipo'), chips(['Mensile', 'Iscrizione', 'Altro'], f.tipo, v => { f.tipo = v; if (!f.importoManuale) f.importo = importoDefault(); }));
  if (f.tipo === 'Mensile') card.append(h('label', {}, 'Mese'), h('select', { onchange: e => { f.mese = e.target.value; f.meseManuale = true; render(); } }, MESI.map(m => h('option', { value: m, selected: m === f.mese }, m))));
  if (f.tipo === 'Altro') card.append(h('label', {}, 'Causale'), h('input', { value: f.causale || '', oninput: e => f.causale = e.target.value }));
  card.append(h('label', {}, 'Importo (€)'), h('input', { type: 'number', inputmode: 'decimal', step: '0.01', value: f.importo, oninput: e => { f.importo = e.target.value; f.importoManuale = true; } }));
  card.append(h('label', {}, 'Modalità'), chips(['Contanti', 'Satispay', 'Bonifico'], f.modalita, v => f.modalita = v));
  card.append(h('label', {}, 'Data'), h('input', { type: 'date', value: f.data, max: oggi(), onchange: e => { f.data = e.target.value; if (f.data && !f.meseManuale) f.mese = MESI[Number(f.data.slice(5, 7)) - 1]; render(); } }));
  card.append(h('label', {}, 'Note (facoltative)'), h('input', { value: f.note, oninput: e => f.note = e.target.value }));
  if (s && f.tipo === 'Mensile' && pagate.has(s.id)) card.append(h('div', { class: 'warn' }, `Attenzione: ${nome(s)} risulta già pagato per ${f.mese} ${ST.anno}.`));
  d.append(card, h('button', { class: 'big ok', onclick: emetti }, '🧾 Registra e crea ricevuta'), h('button', { class: 'big sec', onclick: () => { VIEW = 'home'; render(); } }, 'Annulla'));
  return d;
}

let ULTIME = [];
async function emetti() {
  const f = FORM;
  const s = socio(f.socioId);
  if (!s) return toast('Scegli l\'associato');
  const imp = Math.round(Number(String(f.importo).replace(',', '.')) * 100) / 100;
  if (!(imp > 0)) return toast('Inserisci l\'importo');
  if (!f.data) return toast('Inserisci la data');
  const anno = Number(f.data.slice(0, 4));
  if (f.tipo === 'Altro' && !(f.causale || '').trim()) return toast('Scrivi la causale');
  const chi = [[s, imp]];
  for (const [id, v] of Object.entries(f.fam || {})) {
    const x = socio(id), iv = Math.round(Number(String(v).replace(',', '.')) * 100) / 100;
    if (!x) continue; if (!(iv > 0)) return toast('Importo mancante per ' + nome(x));
    chi.push([x, iv]);
  }
  const giaPagati = chi.filter(([x]) => f.tipo === 'Mensile' && tutteRicevute(anno).some(r => !r.annullata && r.socioId === x.id && r.tipo === 'Mensile' && r.mese === f.mese));
  if (giaPagati.length && !confirm(`Risulta già pagato ${f.mese}: ${giaPagati.map(([x]) => nome(x)).join(', ')}. Registrare comunque?`)) return;
  const n0 = prossimoNumero(anno);
  const riep = chi.map(([x, v], i) => `n. ${n0 + i}/${anno} – ${nome(x)} – ${euro(v)}`).join('\n');
  if (!confirm(`${riep}\n${f.tipo === 'Mensile' ? f.mese : f.tipo} · ${f.modalita} · ${dataIt(f.data)}\n\nConfermi?`)) return;
  const ora = new Date().toISOString();
  ULTIME = chi.map(([x, v], i) => ({ id: uid(), anno, numero: n0 + i, data: f.data, socioId: x.id, paganteId: x.paganteId || x.id, tipo: f.tipo, mese: f.tipo === 'Mensile' ? f.mese : '', causale: f.tipo === 'Altro' ? f.causale.trim() : '',
    importo: v, modalita: f.modalita, note: f.note || '', annullata: false, origine: 'telefono', updatedAt: ora }));
  ST.ricevute.push(...ULTIME); ST.anno = anno; salva();
  VIEW = 'fatto'; render();
}
function vFatto() {
  const L = ULTIME;
  return h('div', {}, h('div', { class: 'card' }, h('h2', {}, L.length > 1 ? `✅ ${L.length} ricevute registrate` : `✅ Ricevuta ${L[0].numero}/${L[0].anno} registrata`),
      L.map(r => h('p', {}, `n. ${r.numero}/${r.anno} – ${nome(socio(r.socioId))} – ${euro(r.importo)}`))),
    h('button', { class: 'big ok', onclick: () => condividiPdf(L) }, L.length > 1 ? '💬 Invia ricevute (WhatsApp…)' : '💬 Invia ricevuta (WhatsApp…)'),
    h('button', { class: 'big sec', onclick: () => apriPdf(L) }, '📄 Apri PDF'),
    h('button', { class: 'big sec', onclick: () => { VIEW = 'nuovo'; FORM = null; render(); } }, '➕ Altro incasso'),
    h('button', { class: 'big sec', onclick: () => { VIEW = 'home'; render(); } }, 'Fine'));
}
function dettaglio(r) {
  const a = prompt(`Ricevuta ${r.numero}/${r.anno}\n1 = invia (WhatsApp…)\n2 = apri PDF\n3 = ${r.annullata ? 'ripristina' : 'annulla la ricevuta'}`, '1');
  if (a === '1') condividiPdf([r]); else if (a === '2') apriPdf([r]);
  else if (a === '3') {
    if (!confirm(r.annullata ? 'Ripristinare la ricevuta?' : 'Annullare la ricevuta? Resta in elenco con la scritta ANNULLATA e il numero non viene riusato.')) return;
    r.annullata = !r.annullata; r.updatedAt = new Date().toISOString(); salva(); render();
  }
}

// ---------- PDF ricevuta (stesso schema del modello del PC) ----------
function pdfRicevute(lista) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  lista.forEach((r, i) => { if (i) doc.addPage(); paginaPdf(doc, r); });
  return doc;
}
function paginaPdf(doc, r) {
  const P = PC(), S = P.associazione, s = socio(r.socioId) || {}, pag = socio(r.paganteId) || s;
  const L = 20; let y = 24; doc.setTextColor(0);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5);
  doc.text(`${S.nomeEsteso} – Codice Fiscale ${S.cf}`, L, y); y += 12;
  if (P.logo) { try { doc.addImage(P.logo, 'PNG', 40, y - 2, 36, 0); } catch {} }
  doc.setFontSize(10);
  const ax = 113; let ay = y + 2;
  doc.setFont('helvetica', 'bold'); doc.text(S.nome, ax, ay); ay += 5.2;
  doc.text('Indirizzo:', ax, ay); doc.setFont('helvetica', 'normal'); doc.text(`${S.citta}, ${S.indirizzo},`, ax + doc.getTextWidth('Indirizzo:') + 1.5, ay); ay += 5.2;
  doc.text(`CAP: ${S.cap} ${S.citta}(${S.provincia})`, ax, ay); ay += 5.2;
  doc.setFont('helvetica', 'bold'); doc.text('Codice Fiscale:', ax, ay); doc.setFont('helvetica', 'normal'); doc.text(S.cf, ax + doc.getTextWidth('Codice Fiscale:') + 1.5, ay);
  y += 46; doc.setFontSize(10.5);
  const riga = (lab, val, gap = 7) => { doc.setFont('helvetica', 'bold'); doc.text(lab, L, y); if (val) { doc.setFont('helvetica', 'normal'); const w = doc.getTextWidth(lab) + 1.8; const ll = doc.splitTextToSize(val, 170 - w); doc.text(ll, L + w, y); y += (ll.length - 1) * 5; } y += gap; };
  riga(`Ricevuta numero ${r.numero} / ${r.anno}`);
  riga('Data:', dataLunga(r.data));
  riga('Ricevuta da:');
  doc.setFont('helvetica', 'normal'); doc.text(`${nome(pag)}${pag.cf ? ' - C.F. ' + pag.cf : ''}`, L, y); y += 7;
  if (pag.id && s.id && pag.id !== s.id) riga('Atleta:', `${nome(s)}${s.cf ? ' - C.F. ' + s.cf : ''}`);
  riga('Importo:', `€ ${impBreve(r.importo)} (${inLettere(r.importo)})`);
  const causale = r.causale || (r.tipo === 'Mensile' ? (S.causaleMensile || 'Quota Associativa - mese di {mese}').replace('{mese}', r.mese).replace('{anno}', r.anno)
    : (S.causaleIscrizione || 'Iscrizione annuale {anno}').replace('{anno}', r.anno).replace('{mese}', ''));
  riga('Causale:', causale, 14);
  riga('Modalità di pagamento:', r.modalita);
  y += 12; doc.setFont('helvetica', 'bold'); doc.text('Firma del Presidente', 130, y);
  if (P.firma) { try { doc.addImage(P.firma, 'PNG', 130, y + 2, 36, 0); } catch {} }
  if (r.annullata) { doc.setTextColor(220, 120, 120); doc.setFontSize(60); doc.text('ANNULLATA', 45, 190, { angle: 25 }); doc.setTextColor(0); }
}
const nomeFile = L => L.length > 1 ? `Ricevute_${L[0].anno}_${L[0].numero}-${L[L.length - 1].numero}_${(socio(L[0].paganteId) || {}).cognome || ''}.pdf`
  : `Ricevuta_${String(L[0].numero).padStart(3, '0')}_${L[0].anno}_${(socio(L[0].paganteId) || {}).cognome || ''}.pdf`;
async function condividiPdf(L) {
  const r = L[0];
  const blob = pdfRicevute(L).output('blob');
  const file = new File([blob], nomeFile(L), { type: 'application/pdf' });
  const s = socio(r.paganteId) || {};
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Ricevute C.S.C. Ray', text: `Ricevut${L.length > 1 ? 'e' : 'a'} ${L.map(x => x.numero + '/' + x.anno).join(', ')} – C.S.C. Ray` }); } catch (e) { if (e.name !== 'AbortError') toast('Condivisione non riuscita'); }
  } else { scarica(blob, nomeFile(L)); toast('PDF scaricato: invialo da WhatsApp' + (s.telefono ? ' a ' + s.telefono : '')); }
}
function apriPdf(L) { const b = pdfRicevute(L).output('blob'); window.open(URL.createObjectURL(b), '_blank') || scarica(b, nomeFile(L)); }
function scarica(blob, nomeF) { const a = h('a', { href: URL.createObjectURL(blob), download: nomeF }); document.body.append(a); a.click(); a.remove(); }

// ---------- scambio con il PC (Google Drive) ----------
async function inviaDrive() {
  if (!ST.ricevute.length) return toast('Nessun incasso da inviare');
  const ora = new Date();
  const ts = ora.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const dati = { tipo: 'cscray-incassi', versione: 1, creato: ora.toISOString(), ricevute: ST.ricevute };
  const file = new File([JSON.stringify(dati)], `incassi_telefono_${ts}.txt`, { type: 'text/plain' });
  let ok = false;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Incassi C.S.C. Ray' }); ok = true; } catch (e) { if (e.name === 'AbortError') return; }
  }
  if (!ok) { scarica(file, file.name); ok = confirm('File scaricato nei Download. Caricalo nella cartella "CSC Ray Sync" di Drive. Fatto?'); }
  else ok = confirm('Hai salvato il file nella cartella "CSC Ray Sync" di Google Drive?');
  if (ok) { ST.ultimoInvio = ora.toISOString(); salva(); render(); toast('Il PC li importerà da solo appena Drive si sincronizza'); }
}
function caricaAssociati() {
  const inp = $('#fileIn'); inp.value = '';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.tipo !== 'cscray-telefono') throw new Error('non è il file associati_per_telefono');
      if (ST.pc && d.creato < ST.pc.creato && !confirm('Questo file è più vecchio di quello già caricato. Usarlo lo stesso?')) return;
      // ricevute già importate dal PC: non sono più "da inviare" se il PC le ha
      ST.pc = d; salva();
      const conflitti = ST.ricevute.filter(r => (d.ricevute || []).some(x => x.anno === r.anno && x.numero === r.numero && x.id !== r.id));
      render();
      toast(`Caricati ${d.soci.length} associati` + (conflitti.length ? ` – ATTENZIONE: numeri doppi con il PC: ${conflitti.map(r => r.numero + '/' + r.anno).join(', ')}` : ''), 6000);
    } catch (e) { alert('File non valido: ' + e.message); }
  };
  inp.click();
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
