/**
 * Gift banner - mobile menu.
 *
 * On mobile the top bar only shows the logo and a menu button. The message and
 * the "choose gift" button move into a panel that this button opens.
 */
(function () {
  'use strict';

  function setUp(toggle) {
    var panel = document.getElementById(toggle.getAttribute('aria-controls'));
    if (!panel || toggle.dataset.giftMenuReady) return;
    toggle.dataset.giftMenuReady = 'true';

    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      panel.classList.toggle('gift-banner__menu--open', open);
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Close when the focus or the pointer leaves the bar entirely.
    document.addEventListener('click', function (event) {
      if (toggle.contains(event.target) || panel.contains(event.target)) return;
      setOpen(false);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') setOpen(false);
    });
  }

  function setUpAll(root) {
    (root || document).querySelectorAll('[data-gift-menu-toggle]').forEach(setUp);
  }

  setUpAll();

  // The theme editor re-renders the section on every setting change.
  document.addEventListener('shopify:section:load', function (event) {
    setUpAll(event.target);
  });
})();
