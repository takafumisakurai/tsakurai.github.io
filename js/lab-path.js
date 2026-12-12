// Both the local adapter and the deployed Adobe library identify a page by
// its file path. Normalize only these real index aliases before either runs.
(() => {
  const url = new URL(location.href);
  if (!/^\/(Cookie|docs|login|pdf_embed)\/$/.test(url.pathname)) return;
  url.pathname += 'index.html';
  try {
    history.replaceState(history.state, '', url.href);
  } catch {
    // A restricted history API must not block the page or the consent UI.
  }
})();
