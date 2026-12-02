(() => {
  const byId = id => document.getElementById(id);
  const estimator = byId('estimate-form');
  const quote = byId('quoteform');
  if (!estimator || !quote || !window.BainesCalculator) return;

  const { calculate, types } = window.BainesCalculator;
  const rates = window.BAINES_RATES || {};
  const type = byId('estimate-type');
  const quantity = byId('estimate-quantity');
  const quantityField = byId('estimate-quantity-field');
  const quantityLabel = byId('estimate-quantity-label');
  const rateNote = byId('estimate-rate');
  const dimensionsField = byId('estimate-dimensions');
  const length = byId('estimate-length');
  const height = byId('estimate-height');
  const result = byId('estimate-result');
  const error = byId('estimate-error');
  const transferError = byId('estimate-transfer-error');
  const measurement = byId('estimate-measurement');
  const bricks = byId('estimate-bricks');
  const price = byId('estimate-price');
  const tax = byId('estimate-tax');
  const format = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 4 });
  const money = new Intl.NumberFormat('en-GB', {
    style: 'currency', currency: 'GBP', trailingZeroDisplay: 'stripIfInteger'
  });
  let lastResult;
  let lastTransfer;

  function clearResult() {
    lastResult = undefined;
    result.hidden = true;
    error.textContent = '';
    transferError.textContent = '';
  }

  function updateFields() {
    const unit = types[type.value]?.unit;
    quantityField.hidden = !unit;
    quantity.disabled = !unit;
    dimensionsField.hidden = Boolean(unit);
    length.disabled = Boolean(unit);
    height.disabled = Boolean(unit);
    quantityLabel.textContent = unit === 'm' ? 'Tray DPC length (linear metres)' : 'Area (m²)';
    const rate = rates.rates?.[type.value];
    rateNote.textContent = unit && rates.enabled && rate
      ? money.format(rate) + (unit === 'm' ? ' per linear metre' : ' per m²')
      : '';
  }

  estimator.addEventListener('input', clearResult);
  estimator.addEventListener('change', clearResult);
  type.addEventListener('change', () => {
    if (types[type.value]?.unit !== lastUnit) quantity.value = '';
    updateFields();
    lastUnit = types[type.value]?.unit;
  });
  estimator.addEventListener('reset', () => {
    clearResult();
    queueMicrotask(() => {
      updateFields();
      lastUnit = types[type.value]?.unit;
    });
  });
  estimator.addEventListener('submit', event => {
    event.preventDefault();
    clearResult();
    const calculated = calculate({
      type: type.value, quantity: quantity.value, length: length.value, height: height.value
    }, rates);

    if (!calculated.ok) {
      const errors = {
        type: [type, 'Choose the work you would like me to estimate.'],
        quantity: [quantity, 'Enter a measurement of 0.01 or more. For very large measurements, tell me about your project in the quote form.'],
        length: [length, 'Enter a wall length from 0.1 to 100 metres.'],
        height: [height, 'Enter a wall height from 0.1 to 3 metres.']
      };
      const [field, message] = errors[calculated.field];
      error.textContent = message;
      field.focus();
      return;
    }

    lastResult = calculated;
    const subject = calculated.dimensions ? 'wall area' : calculated.label;
    measurement.textContent = format.format(calculated.quantity) + ' ' + calculated.unit + ' of ' + subject;
    bricks.hidden = calculated.bricks === null;
    bricks.textContent = calculated.bricks === null ? '' : 'Approx. ' + format.format(calculated.bricks) + ' standard bricks before waste.';
    price.textContent = calculated.price
      ? 'Estimated labour ' + money.format(calculated.price.total)
      : 'Send me these measurements for a free labour-only quote.';
    tax.textContent = calculated.price?.vatLabel || '';
    tax.hidden = !tax.textContent;
    result.hidden = false;
    measurement.focus();
  });

  byId('estimate-use').addEventListener('click', () => {
    if (!lastResult) return;

    const { service, measure, details, name } = quote.elements;
    const estimate = lastResult;
    const size = format.format(estimate.quantity) + ' ' + estimate.unit;
    const dimensions = estimate.dimensions
      ? estimate.dimensions.length + ' m long × ' + estimate.dimensions.height + ' m high (' + size + ')'
      : size;
    const summary = [
      'Calculator details: ' + estimate.label + '. ' + dimensions + '.',
      estimate.bricks === null ? '' : 'Approx. ' + estimate.bricks + ' bricks before waste.',
      estimate.price ? 'Indicative labour estimate ' + money.format(estimate.price.total) + '. ' + (estimate.price.vatLabel || '') : 'Labour price to be confirmed.'
    ].filter(Boolean).join(' ');

    // Replace the previous estimate only if the customer has left its paragraph intact.
    const paragraphs = details.value.split('\n\n');
    const previous = lastTransfer ? paragraphs.lastIndexOf(lastTransfer.summary) : -1;
    if (previous !== -1) {
      paragraphs[previous] = summary;
    } else if (!paragraphs.includes(summary)) {
      if (details.value) paragraphs.push(summary);
      else paragraphs[0] = summary;
    }
    const notes = paragraphs.join('\n\n');
    if (details.maxLength > 0 && notes.length > details.maxLength) {
      transferError.textContent = 'Your project notes are too long to add these details. You can copy the measurements into the quote form.';
      return;
    }

    transferError.textContent = '';
    if (!measure.value || measure.value === lastTransfer?.dimensions) measure.value = dimensions;
    if (!service.value || service.value === lastTransfer?.selectedService) service.value = estimate.service;
    details.value = notes;
    lastTransfer = {
      summary,
      dimensions,
      selectedService: service.value === estimate.service ? service.value : undefined
    };
    quote.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    name.focus({ preventScroll: true });
  });

  if (quote.elements.service.value === 'restoration') type.value = 'repoint';
  let lastUnit = types[type.value]?.unit;
  updateFields();
  byId('estimate-fields').disabled = false;
})();
