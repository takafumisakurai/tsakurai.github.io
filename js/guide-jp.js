(() => {
  const draw = () => Signals.draw(document.querySelector('.hero canvas'), Signals.forms[0], document.documentElement.dataset.theme === 'dark');
  draw();
  document.getElementById('lab-theme').addEventListener('click', draw);
})();
