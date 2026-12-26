if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {
    // Offline é bônus: se o registro falhar (contexto não seguro,
    // navegador sem suporte ou sw.js indisponível), a conferência segue
    // online sem mudança para a pessoa. Não registrar no console do
    // produto, que a baseline mantém silencioso (A39).
  });
}
