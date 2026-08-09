/**
 * Gift Guide grid - hotspots, quick view and add to cart.
 *
 * Every grid image has a hotspot that opens the popup rendered for its product.
 * Inside the popup the option groups drive a lookup against the variant list
 * that Liquid printed, which keeps the price, the variant id and the button
 * state in sync with the shopper's choice.
 */
(function () {
  'use strict';

  var FOCUSABLE = [
    'button',
    '[href]',
    'select',
    'input:not([type="hidden"])',
    'textarea',
    '[tabindex]'
  ]
    .map(function (selector) {
      return selector + ':not([tabindex="-1"])';
    })
    .join(', ');

  /* ------------------------------------------------------------------------
     Listbox
     Turns the button and list that Liquid printed next to a `<select>` into a
     working drop-down, because the design highlights the open list in a way a
     native option list cannot be styled to do. The `<select>` stays the single
     source of truth, so the rest of the popup never has to know about this.
     ------------------------------------------------------------------------ */

  /** @param {HTMLElement} root - the `[data-gift-select]` wrapper. */
  function GiftSelect(root) {
    this.root = root;
    this.select = root.querySelector('select');
    this.toggle = root.querySelector('[data-gift-select-toggle]');
    this.valueEl = root.querySelector('[data-gift-select-value]');
    this.list = root.querySelector('[data-gift-select-list]');
    this.options = Array.prototype.slice.call(root.querySelectorAll('[role="option"]'));
    this.activeIndex = -1;

    this.onDocumentPointerDown = this.onDocumentPointerDown.bind(this);

    this.bind();
    this.syncFromSelect();
  }

  GiftSelect.prototype.bind = function () {
    var self = this;

    this.toggle.addEventListener('click', function () {
      if (self.isOpen()) self.close();
      else self.open();
    });

    this.toggle.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      self.open();
    });

    this.list.addEventListener('keydown', this.onListKeydown.bind(this));

    this.options.forEach(function (option, index) {
      // `mousemove` rather than `mouseenter`, so the highlight only follows a
      // pointer the shopper is actually moving.
      option.addEventListener('mousemove', function () {
        self.setActive(index);
      });

      option.addEventListener('click', function () {
        self.choose(index);
      });
    });
  };

  GiftSelect.prototype.isOpen = function () {
    return !this.list.hidden;
  };

  GiftSelect.prototype.open = function () {
    if (this.isOpen()) return;

    this.list.hidden = false;
    this.root.classList.add('gift-popup__select--open');
    this.toggle.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', this.onDocumentPointerDown);

    this.setActive(this.selectedIndex() === -1 ? 0 : this.selectedIndex());
    this.list.focus();
  };

  GiftSelect.prototype.close = function (returnFocus) {
    if (!this.isOpen()) return;

    this.list.hidden = true;
    this.root.classList.remove('gift-popup__select--open');
    this.toggle.setAttribute('aria-expanded', 'false');
    this.list.removeAttribute('aria-activedescendant');
    document.removeEventListener('pointerdown', this.onDocumentPointerDown);

    this.options.forEach(function (option) {
      option.classList.remove('gift-popup__select-option--active');
    });

    if (returnFocus) this.toggle.focus();
  };

  GiftSelect.prototype.onDocumentPointerDown = function (event) {
    if (!this.root.contains(event.target)) this.close();
  };

  GiftSelect.prototype.selectedIndex = function () {
    var value = this.select.value;

    for (var i = 0; i < this.options.length; i++) {
      if (this.options[i].dataset.value === value) return i;
    }

    return -1;
  };

  /** Moves the highlight, scrolling it into view for long lists. */
  GiftSelect.prototype.setActive = function (index) {
    if (index < 0 || index >= this.options.length || index === this.activeIndex) return;

    this.options.forEach(function (option) {
      option.classList.remove('gift-popup__select-option--active');
    });

    var option = this.options[index];
    option.classList.add('gift-popup__select-option--active');
    this.list.setAttribute('aria-activedescendant', option.id);
    this.activeIndex = index;

    if (option.offsetTop < this.list.scrollTop) {
      this.list.scrollTop = option.offsetTop;
    } else if (option.offsetTop + option.offsetHeight > this.list.scrollTop + this.list.clientHeight) {
      this.list.scrollTop = option.offsetTop + option.offsetHeight - this.list.clientHeight;
    }
  };

  /** Writes the choice back to the `<select>` and lets the popup react to it. */
  GiftSelect.prototype.choose = function (index) {
    var option = this.options[index];
    if (!option) return;

    this.select.value = option.dataset.value;
    this.select.dispatchEvent(new Event('change', { bubbles: true }));

    this.syncFromSelect();
    this.close(true);
  };

  GiftSelect.prototype.syncFromSelect = function () {
    var index = this.selectedIndex();

    this.options.forEach(function (option, i) {
      option.setAttribute('aria-selected', String(i === index));
    });

    if (index !== -1) this.valueEl.textContent = this.options[index].dataset.value;
  };

  GiftSelect.prototype.onListKeydown = function (event) {
    var last = this.options.length - 1;
    var handled = true;

    // Tab keeps its normal job of moving on, it just shuts the list first.
    if (event.key === 'Tab') {
      this.close();
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        this.setActive(Math.min(this.activeIndex + 1, last));
        break;
      case 'ArrowUp':
        this.setActive(Math.max(this.activeIndex - 1, 0));
        break;
      case 'Home':
        this.setActive(0);
        break;
      case 'End':
        this.setActive(last);
        break;
      case 'Enter':
      case ' ':
        this.choose(this.activeIndex);
        break;
      case 'Escape':
        this.close(true);
        break;
      default:
        handled = false;
    }

    if (!handled) return;
    event.preventDefault();
    // Escape belongs to the list while it is open, not to the popup behind it.
    event.stopPropagation();
  };

  /**
   * Locks the page behind the popup without the layout jumping when the
   * scrollbar disappears.
   */
  var scrollLock = {
    depth: 0,
    on: function () {
      if (this.depth++ > 0) return;
      var gap = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.paddingRight = gap > 0 ? gap + 'px' : '';
      document.body.classList.add('gift-scroll-locked');
    },
    off: function () {
      if (--this.depth > 0) return;
      this.depth = 0;
      document.body.style.paddingRight = '';
      document.body.classList.remove('gift-scroll-locked');
    }
  };

  /**
   * One quick view popup.
   *
   * @param {HTMLElement} root - the `[data-gift-popup]` wrapper.
   * @param {Object} giftRule - free gift settings shared by the whole section.
   */
  function GiftPopup(root, giftRule) {
    this.root = root;
    this.giftRule = giftRule;
    this.dialog = root.querySelector('.gift-popup__dialog');
    this.form = root.querySelector('[data-gift-form]');
    this.priceEl = root.querySelector('[data-gift-price]');
    this.variantInput = root.querySelector('[data-gift-variant-id]');
    this.feedback = root.querySelector('[data-gift-feedback]');
    this.submit = root.querySelector('[data-gift-submit]');
    this.optionInputs = Array.prototype.slice.call(root.querySelectorAll('[data-gift-option]'));
    this.variants = this.readVariants();
    this.opener = null;

    this.onKeydown = this.onKeydown.bind(this);

    this.bind();
    // Order matters: the listboxes read the value the pre-selection leaves on
    // their `<select>`, so they render the right label from the start.
    this.preselectSingleValues();
    this.selects = Array.prototype.map.call(root.querySelectorAll('[data-gift-select]'), function (element) {
      return new GiftSelect(element);
    });
    this.refresh();
  }

  GiftPopup.prototype.readVariants = function () {
    var script = this.root.querySelector('[data-gift-variants]');

    try {
      return JSON.parse(script.textContent);
    } catch (error) {
      console.error('Gift grid: could not read the variant list.', error);
      return [];
    }
  };

  GiftPopup.prototype.bind = function () {
    var self = this;

    this.root.querySelectorAll('[data-gift-popup-close]').forEach(function (button) {
      button.addEventListener('click', function () {
        self.close();
      });
    });

    // Clicking the backdrop, which is the wrapper itself, closes the popup.
    this.root.addEventListener('click', function (event) {
      if (event.target === self.root) self.close();
    });

    this.optionInputs.forEach(function (input) {
      input.addEventListener('change', function () {
        self.clearFeedback();
        self.refresh();
      });
    });

    this.form.addEventListener('submit', function (event) {
      event.preventDefault();
      self.addToCart();
    });
  };

  /**
   * An option with a single value can only ever resolve one way, so it is
   * picked up front and the shopper only chooses what actually varies.
   */
  GiftPopup.prototype.preselectSingleValues = function () {
    var byPosition = {};

    this.optionInputs.forEach(function (input) {
      var position = input.dataset.optionPosition;
      byPosition[position] = (byPosition[position] || 0) + (input.tagName === 'SELECT' ? input.options.length - 1 : 1);
    });

    this.optionInputs.forEach(function (input) {
      if (byPosition[input.dataset.optionPosition] !== 1) return;

      if (input.tagName === 'SELECT') {
        input.selectedIndex = 1;
      } else {
        input.checked = true;
      }
    });
  };

  /**
   * @returns {Array<string|null>} the chosen value per option position, with a
   *   null for any group the shopper has not answered yet.
   */
  GiftPopup.prototype.selectedOptions = function () {
    var values = [];

    this.optionInputs.forEach(function (input) {
      var index = Number(input.dataset.optionPosition) - 1;
      if (values[index] === undefined) values[index] = null;

      var chosen = input.tagName === 'SELECT' ? input.value : input.checked && input.value;
      if (chosen) values[index] = chosen;
    });

    return values;
  };

  GiftPopup.prototype.findVariant = function (selected) {
    // Nothing to choose from on a product that only has the default variant.
    if (!this.optionInputs.length) {
      return (
        this.variants.filter(function (variant) {
          return variant.available;
        })[0] ||
        this.variants[0] ||
        null
      );
    }

    if (!selected.length || selected.indexOf(null) !== -1) return null;

    return (
      this.variants.filter(function (variant) {
        return selected.every(function (value, index) {
          return variant.options[index] === value;
        });
      })[0] || null
    );
  };

  /** Keeps the price, the hidden variant id and the button label in sync. */
  GiftPopup.prototype.refresh = function () {
    var variant = this.findVariant(this.selectedOptions());
    var soldOut = Boolean(variant) && !variant.available;

    this.variantInput.value = variant ? variant.id : '';
    if (variant && this.priceEl) this.priceEl.textContent = variant.price;

    this.submit.classList.toggle('gift-popup__submit--disabled', soldOut);
    this.submit.querySelector('[data-gift-submit-label]').textContent = soldOut
      ? window.variantStrings.soldOut
      : window.variantStrings.addToCart;
  };

  /**
   * A free gift is added whenever the chosen variant carries every value in the
   * rule, for example "Black" and "Medium". Each entry can list alternatives so
   * one rule covers catalogues that label the same size differently.
   */
  GiftPopup.prototype.qualifiesForGift = function (variant) {
    if (!this.giftRule || !variant) return false;

    var options = variant.options.map(function (value) {
      return String(value).trim().toLowerCase();
    });

    return this.giftRule.values.every(function (alternatives) {
      return alternatives.some(function (value) {
        return options.indexOf(value) !== -1;
      });
    });
  };

  /**
   * The gift is a gift, so it is only worth adding when the cart has not been
   * given one already.
   *
   * @returns {Promise<boolean>}
   */
  GiftPopup.prototype.giftAlreadyInCart = function () {
    var giftId = this.giftRule.variantId;

    return fetch(window.routes.cart_url + '.js', { headers: { Accept: 'application/json' } })
      .then(function (response) {
        return response.json();
      })
      .then(function (cart) {
        return cart.items.some(function (item) {
          return item.id === giftId;
        });
      })
      .catch(function () {
        // A failed lookup should not stop the shopper adding what they picked.
        return false;
      });
  };

  GiftPopup.prototype.addToCart = function () {
    var self = this;
    var variant = this.findVariant(this.selectedOptions());

    if (!variant) {
      this.showFeedback(this.missingOptionMessage(), true);
      return;
    }

    if (!variant.available) {
      this.showFeedback(window.variantStrings.soldOut, true);
      return;
    }

    var qualifies = this.qualifiesForGift(variant);
    var withGift = false;

    this.setLoading(true);

    (qualifies ? this.giftAlreadyInCart() : Promise.resolve(true))
      .then(function (hasGift) {
        var items = [{ id: variant.id, quantity: 1 }];
        withGift = qualifies && !hasGift;
        if (withGift) items.push({ id: self.giftRule.variantId, quantity: 1 });

        return fetch(window.routes.cart_add_url + '.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items: items })
        });
      })
      .then(function (response) {
        return response.json().then(function (body) {
          if (!response.ok) throw new Error(body.description || body.message);
          return body;
        });
      })
      .then(function () {
        var message = self.form.dataset.productTitle + ' was added to your cart.';
        if (withGift) message += ' ' + self.giftRule.title + ' was added too, on us.';

        self.showFeedback(message, false);
        document.dispatchEvent(new CustomEvent('gift:cart-updated'));
      })
      .catch(function (error) {
        self.showFeedback(error.message || window.cartStrings.error, true);
      })
      .finally(function () {
        self.setLoading(false);
      });
  };

  /** Names the first group the shopper still has to answer. */
  GiftPopup.prototype.missingOptionMessage = function () {
    var selected = this.selectedOptions();
    var missing = this.optionInputs.filter(function (input) {
      return !selected[Number(input.dataset.optionPosition) - 1];
    })[0];

    var group = missing ? missing.closest('.gift-popup__option') : null;
    var label = group ? group.querySelector('.gift-popup__option-label') : null;

    return 'Please choose ' + (label ? label.textContent.trim().toLowerCase() : 'an option') + '.';
  };

  GiftPopup.prototype.setLoading = function (loading) {
    this.submit.disabled = loading;
    this.submit.classList.toggle('gift-popup__submit--loading', loading);
  };

  GiftPopup.prototype.showFeedback = function (message, isError) {
    this.feedback.textContent = message;
    this.feedback.classList.toggle('gift-popup__feedback--error', Boolean(isError));
    this.feedback.hidden = false;
  };

  GiftPopup.prototype.clearFeedback = function () {
    this.feedback.hidden = true;
    this.feedback.textContent = '';
  };

  GiftPopup.prototype.open = function (opener) {
    this.opener = opener || null;
    this.clearFeedback();
    this.root.hidden = false;
    scrollLock.on();
    document.addEventListener('keydown', this.onKeydown);

    // Let the browser paint the hidden state first so the entrance animation runs.
    window.requestAnimationFrame(
      function () {
        this.root.classList.add('gift-popup--open');
        var target = this.dialog.querySelector(FOCUSABLE);
        if (target) target.focus();
      }.bind(this)
    );
  };

  GiftPopup.prototype.close = function () {
    if (this.root.hidden) return;

    this.selects.forEach(function (select) {
      select.close();
    });

    this.root.classList.remove('gift-popup--open');
    this.root.hidden = true;
    scrollLock.off();
    document.removeEventListener('keydown', this.onKeydown);

    if (this.opener) this.opener.focus();
    this.opener = null;
  };

  GiftPopup.prototype.onKeydown = function (event) {
    if (event.key === 'Escape') {
      this.close();
      return;
    }

    if (event.key !== 'Tab') return;

    // Keep the keyboard inside the dialog while it is open.
    var stops = Array.prototype.filter.call(this.dialog.querySelectorAll(FOCUSABLE), function (element) {
      return !element.disabled && element.offsetParent !== null;
    });
    if (!stops.length) return;

    var first = stops[0];
    var last = stops[stops.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  function setUpSection(section) {
    // Setting the same markup up twice would leave two handlers on everything,
    // which cancel each other out: two toggles open then close the list, and
    // two submits add the product to the cart twice.
    if (section.dataset.giftGridReady) return;
    section.dataset.giftGridReady = 'true';

    var giftRule = null;

    if (section.dataset.giftVariantId) {
      giftRule = {
        variantId: Number(section.dataset.giftVariantId),
        title: section.dataset.giftTitle,
        // "Black, Medium|M" -> [['black'], ['medium', 'm']]
        values: (section.dataset.giftMatch || '')
          .split(',')
          .map(function (group) {
            return group
              .split('|')
              .map(function (value) {
                return value.trim().toLowerCase();
              })
              .filter(Boolean);
          })
          .filter(function (group) {
            return group.length > 0;
          })
      };
    }

    var popups = {};
    section.querySelectorAll('[data-gift-popup]').forEach(function (element) {
      popups[element.id] = new GiftPopup(element, giftRule);
    });

    section.querySelectorAll('[data-gift-hotspot]').forEach(function (hotspot) {
      hotspot.addEventListener('click', function () {
        var popup = popups[hotspot.dataset.giftHotspot];
        if (popup) popup.open(hotspot);
      });
    });
  }

  document.querySelectorAll('[data-gift-grid]').forEach(setUpSection);

  // The theme editor re-renders a section on every change, so wire it up again.
  document.addEventListener('shopify:section:load', function (event) {
    event.target.querySelectorAll('[data-gift-grid]').forEach(setUpSection);
  });
})();
