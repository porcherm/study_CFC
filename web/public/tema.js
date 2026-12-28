// Antes do primeiro desenho, para a tela não piscar. Fica em arquivo porque a política de segurança recusa script dentro da página.
(function () {
  var t = null;
  try { t = localStorage.getItem("tema"); } catch (e) {}
  document.documentElement.dataset.tema = t || (matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro");
})();
