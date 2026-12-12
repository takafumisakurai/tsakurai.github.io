(() => {
  'use strict';
  // Only a fixed demo product is selected before the existing consent gate.
  // Changing the picker never initiates delivery.
  const picker = document.getElementById('product');
  const selection = /^#ts-lab-(notebook|mug|bag|pen)$/.exec(location.hash);
  if (selection) picker.value = selection[1];
  function display() {
    const id = 'ts-lab-' + picker.value;
    document.getElementById('shop-item-id').textContent = id;
    document.getElementById('shop-link').href = '/lab/shop.html#' + id;
  }
  picker.addEventListener('change',display);
  display();
})();
