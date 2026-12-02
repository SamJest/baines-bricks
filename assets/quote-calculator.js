(() => {
  const byId = id => document.getElementById(id);
  const form = byId('estimate-form');
  const quote = byId('quoteform');
  if (!form || !quote || !window.BainesCalculator) return;

  const { calculate, types } = window.BainesCalculator;
  const config = window.BAINES_RATES || {};
  const type = byId('estimate-type');
  const mode = byId('estimate-mode');
  const quantity = byId('estimate-quantity');
  const length = byId('estimate-length');
  const height = byId('estimate-height');
  const openings = byId('estimate-openings');
  const add = byId('estimate-add');
  const cancel = byId('estimate-cancel');
  const items = byId('estimate-items');
  const use = byId('estimate-use');
  const status = byId('estimate-status');
  const error = byId('estimate-error');
  const attachment = byId('quote-estimate-attachment');
  const estimateField = byId('quote-estimate');
  const decimal = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 4 });
  const currency = new Intl.NumberFormat('en-GB', {
    style: 'currency', currency: 'GBP', trailingZeroDisplay: 'stripIfInteger'
  });
  const money = pennies => currency.format(pennies / 100);
  const lines = [];
  const bonds = ['half-bond', 'quarter-bond'];
  const choices = [...document.querySelectorAll('[data-choose-bond]')];
  let editing = null;
  let previousService;

  function currentInput() {
    return {
      type: type.value,
      mode: mode.value,
      quantity: quantity.value,
      length: length.value,
      height: height.value,
      openings: [...openings.children].map(row => {
        const [width, rise] = row.querySelectorAll('input');
        return { width: width.value, height: rise.value };
      })
    };
  }

  function setGroup(id, visible) {
    const group = byId(id);
    group.hidden = !visible;
    group.querySelectorAll('input, select, button').forEach(control => {
      control.disabled = !visible;
    });
  }

  function updateEditor() {
    const { unit } = types[type.value];
    const measured = !unit || (unit === 'm²' && mode.value === 'section');
    setGroup('estimate-mode-field', unit === 'm²');
    setGroup('estimate-quantity-field', !measured);
    setGroup('estimate-dimensions', measured);
    byId('estimate-quantity-label').textContent = unit === 'm' ? 'Tray DPC length (m)' : 'Area (m²)';
    quantity.placeholder = unit === 'm' ? 'e.g. 8.5' : 'e.g. 20';
    byId('estimate-wall-guide').hidden = unit === 'm';
    byId('estimate-tray-guide').hidden = unit !== 'm';
    const rate = config.rates?.[type.value];
    byId('estimate-rate').textContent = config.enabled && rate
      ? currency.format(rate) + ' per ' + (unit === 'm' ? 'linear metre' : 'm²')
      : 'Measurements for a free quote';
    updateComparison();
  }

  function updateComparison() {
    const visible = bonds.includes(type.value) && config.enabled;
    byId('estimate-compare').hidden = !visible;
    if (!visible) return;

    const input = currentInput();
    const comparisons = bonds.map(bond => calculate({ ...input, type: bond }, config));
    const sameArea = comparisons.every(item => item.ok && item.price);
    byId('estimate-compare-note').textContent = sameArea
      ? 'Labour for the same ' + decimal.format(comparisons[0].quantity) + ' m² section.'
      : 'Enter a wall area to compare labour prices for the same section.';
    choices.forEach((choice, index) => {
      const selected = type.value === bonds[index];
      const output = byId(index === 0 ? 'estimate-half-price' : 'estimate-quarter-price');
      const rate = config.rates[bonds[index]];
      output.textContent = sameArea ? money(comparisons[index].price.pennies) : currency.format(rate) + '/m²';
      choice.textContent = selected ? 'Selected' : 'Choose ' + types[bonds[index]].label.toLowerCase();
      choice.disabled = selected;
      choice.closest('.estimate-bond').classList.toggle('is-selected', selected);
    });
  }

  function createOpening(values = {}) {
    const row = byId('estimate-opening-template').content.firstElementChild.cloneNode(true);
    const [width, rise] = row.querySelectorAll('input');
    width.value = values.width || '';
    rise.value = values.height || '';
    row.querySelector('button').addEventListener('click', () => {
      const focus = row.nextElementSibling?.querySelector('input') || byId('estimate-add-opening');
      row.remove();
      error.textContent = '';
      updateComparison();
      focus.focus();
    });
    openings.append(row);
    return width;
  }

  function describe(item) {
    const size = decimal.format(item.quantity) + ' ' + item.unit;
    const { dimensions } = item;
    if (!dimensions) return size;
    let detail = decimal.format(dimensions.length) + ' × ' + decimal.format(dimensions.height) + ' m · ' + size;
    if (dimensions.deducted) detail += ' after deducting ' + decimal.format(dimensions.deducted) + ' m²';
    return detail;
  }

  function total() {
    return lines.reduce((sum, line) => sum + (line.item.price?.pennies || 0), 0);
  }

  function renderEstimate() {
    const fragment = document.createDocumentFragment();
    lines.forEach(({ item }, index) => {
      const row = byId('estimate-item-template').content.firstElementChild.cloneNode(true);
      row.querySelector('strong').textContent = item.label;
      row.querySelector('.estimate-item-price').textContent = item.price ? money(item.price.pennies) : 'Quote on request';
      const parts = [describe(item)];
      if (item.price) parts.push(currency.format(item.price.rate) + '/' + item.unit);
      if (item.bricks !== null) parts.push('Approx. ' + decimal.format(item.bricks) + ' bricks before waste');
      row.querySelector('.estimate-item-detail').textContent = parts.join(' · ');
      const [edit, remove] = row.querySelectorAll('button');
      edit.setAttribute('aria-label', 'Edit item ' + (index + 1) + ', ' + item.label);
      remove.setAttribute('aria-label', 'Remove item ' + (index + 1) + ', ' + item.label);
      edit.addEventListener('click', () => editLine(index));
      remove.addEventListener('click', () => {
        lines.splice(index, 1);
        if (editing === index) finishEdit();
        else if (editing !== null && editing > index) editing -= 1;
        renderEstimate();
        status.textContent = item.label + ' removed.';
        (items.children[Math.min(index, lines.length - 1)]?.querySelector('button') || type).focus();
      });
      fragment.append(row);
    });
    items.replaceChildren(fragment);
    const unpriced = lines.filter(line => !line.item.price).length;
    byId('estimate-total').textContent = total() || !lines.length ? money(total()) : 'Quote on request';
    byId('estimate-total-note').textContent = !lines.length ? 'Add an item to get started.'
      : unpriced ? unpriced + (unpriced === 1 ? ' item needs' : ' items need') + ' a separate quote.'
      : 'Labour only';
    use.disabled = !lines.length;
    byId('estimate-view').hidden = !lines.length;
  }

  function loadInput(input) {
    type.value = input.type;
    quantity.dataset.unit = types[type.value].unit || "";
    mode.value = input.mode;
    quantity.value = input.quantity;
    length.value = input.length;
    height.value = input.height;
    openings.replaceChildren();
    input.openings.forEach(createOpening);
    updateEditor();
  }

  function editLine(index) {
    editing = index;
    loadInput(lines[index].input);
    add.textContent = 'Save changes';
    cancel.hidden = false;
    status.textContent = '';
    error.textContent = '';
    byId('estimate-editor-heading').focus();
  }

  function finishEdit() {
    editing = null;
    add.textContent = 'Add to estimate';
    cancel.hidden = true;
  }

  type.addEventListener('change', () => {
    if (quantity.dataset.unit !== types[type.value].unit) quantity.value = '';
    quantity.dataset.unit = types[type.value].unit || '';
    updateEditor();
  });
  mode.addEventListener('change', updateEditor);
  form.addEventListener('input', () => {
    error.textContent = '';
    updateComparison();
  });
  byId('estimate-add-opening').addEventListener('click', () => createOpening().focus());
  for (const choice of choices) {
    choice.addEventListener('click', () => {
      type.value = choice.dataset.chooseBond;
      updateEditor();
      add.focus();
    });
  }
  cancel.addEventListener('click', () => {
    const original = lines[editing].input;
    finishEdit();
    loadInput({ ...original, quantity: '', length: '', height: '', openings: [] });
    error.textContent = '';
    type.focus();
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const input = currentInput();
    const item = calculate(input, config);
    if (!item.ok) {
      if (item.field === 'opening') {
        error.textContent = 'Each opening needs a positive width and height that fit within the wall section.';
        openings.children[item.index].querySelectorAll('input')[item.axis === 'width' ? 0 : 1].focus();
        return;
      }
      const fields = {
        quantity: [quantity, 'Enter a measurement of 0.01 or more. For unusually large projects, contact me directly.'],
        length: [length, 'Enter a wall length from 0.1 to 100 metres.'],
        height: [height, 'Enter a wall height from 0.1 to 3 metres.'],
        openings: [byId('estimate-add-opening'), 'The openings must leave at least 0.01 m² of wall.'],
        type: [type, 'Choose the work you would like me to estimate.']
      };
      const [control, message] = fields[item.field];
      error.textContent = message;
      control.focus();
      return;
    }

    const index = editing ?? lines.length;
    const nextTotal = total() - (lines[index]?.item.price?.pennies || 0) + (item.price?.pennies || 0);
    if (!Number.isSafeInteger(nextTotal)) {
      error.textContent = 'This project is too large for the estimator. Contact me for a quote.';
      return;
    }
    lines[index] = { input, item };
    status.textContent = item.label + (editing === null ? ' added.' : ' updated.')
      + (nextTotal ? ' Labour estimate so far ' + money(nextTotal) + '.' : '');
    finishEdit();
    loadInput({ ...input, quantity: '', length: '', height: '', openings: [] });
    renderEstimate();
  });

  use.addEventListener('click', () => {
    const { service, name } = quote.elements;
    const commonService = lines.every(line => line.item.service === lines[0].item.service)
      ? lines[0].item.service : 'other';
    if (!service.value || service.value === previousService) {
      service.value = commonService;
      previousService = commonService;
    }
    const breakdown = lines.map(({ item }) => {
      const openings = item.dimensions?.openings;
      const measurements = openings?.length
        ? ' Openings (m): ' + openings.map(opening => opening.width + ' × ' + opening.height).join(', ') + '.'
        : '';
      const bricks = item.bricks === null ? '' : ' Approx. ' + item.bricks + ' bricks before waste.';
      const price = item.price
        ? money(item.price.pennies) + ' (' + currency.format(item.price.rate) + '/' + item.unit + ')'
        : 'quote on request';
      return item.label + ': ' + describe(item) + ' — ' + price + '.' + measurements + bricks;
    });
    const priced = lines.filter(line => line.item.price).length;
    const summary = priced
      ? 'Estimated labour for priced items: ' + money(total()) + '.'
      : 'Please quote for the measured work.';
    estimateField.value = ['Brickwork calculator', ...breakdown, summary].join('\n');
    estimateField.disabled = false;
    attachment.hidden = false;
    quote.scrollIntoView({ block: 'start' });
    name.focus({ preventScroll: true });
  });

  byId('quote-estimate-remove').addEventListener('click', () => {
    attachment.hidden = true;
    estimateField.disabled = true;
    estimateField.value = '';
    quote.elements.details.focus();
  });
  if (quote.elements.service.value === 'restoration') type.value = 'repoint';
  quantity.dataset.unit = types[type.value].unit || '';
  updateEditor();
  byId('estimate-fields').disabled = false;
})();
