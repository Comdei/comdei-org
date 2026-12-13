// comdei.org · portão da poeira dourada. Pequeno de propósito: decide se a cena entra.
// Sem WebGL, com movimento reduzido ou economia de dados, a home fica como está (pintura estática).
// Não cria contexto WebGL de teste (custa caro no celular): a cena tenta uma vez e, se falhar, some.
(function () {
  var cena = new URL('poeira-cena.js', document.currentScript.src).href;
  var canvas = document.getElementById('poeira');
  if (!canvas || !window.WebGLRenderingContext) return;
  var hero = canvas.closest('.tr-hero');
  function mm(q) { return window.matchMedia && matchMedia(q).matches; }
  if (mm('(prefers-reduced-motion: reduce)') || mm('(prefers-reduced-data: reduce)')) return;
  var c = navigator.connection;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return;
  function carregar() {
    import(cena).then(function (m) {
      try { m.iniciar(canvas, hero); } catch (e) { canvas.remove(); }
    }).catch(function () {});
  }
  // Só depois da pintura e do texto, com folga de 2,5 s: no 4G não disputa banda nem CPU com a primeira tela.
  function ocioso() { ('requestIdleCallback' in window) ? requestIdleCallback(carregar, { timeout: 2000 }) : carregar(); }
  function depois() { setTimeout(ocioso, 2500); }
  if (document.readyState === 'complete') depois(); else addEventListener('load', depois, { once: true });
})();
