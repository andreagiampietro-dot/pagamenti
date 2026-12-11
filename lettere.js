// Importo in lettere (italiano). 40 -> "Quaranta", 12.5 -> "Dodici/50"
(function () {
  const U = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci',
    'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'];
  const D = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
  function sotto100(n) {
    if (n < 20) return U[n];
    const d = Math.floor(n / 10), u = n % 10;
    let s = D[d];
    if (u === 1 || u === 8) s = s.slice(0, -1);
    return u ? s + U[u] : s;
  }
  function sotto1000(n) {
    const c = Math.floor(n / 100), r = n % 100;
    let s = c ? (c === 1 ? 'cento' : U[c] + 'cento') : '';
    if (c && (r === 8 || (r >= 80 && r < 90))) s = s.slice(0, -1); // centotto, centottanta
    return s + (r ? sotto100(r) : '');
  }
  function intero(n) {
    if (n === 0) return 'zero';
    let s = '';
    const mil = Math.floor(n / 1e6), mig = Math.floor((n % 1e6) / 1000), r = n % 1000;
    if (mil) s += mil === 1 ? 'unmilione' : intero(mil) + 'milioni';
    if (mig) s += mig === 1 ? 'mille' : sotto1000(mig) + 'mila';
    if (r) s += sotto1000(r);
    return s;
  }
  window.inLettere = function (importo) {
    const v = Math.round(Number(importo || 0) * 100);
    const e = Math.floor(v / 100), c = v % 100;
    let s = intero(e);
    s = s.charAt(0).toUpperCase() + s.slice(1);
    return c ? `${s}/${String(c).padStart(2, '0')}` : s;
  };
})();
