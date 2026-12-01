(() => {
  const byId = id => document.getElementById(id);
  const estimator = byId('estimate-form');
  const quote = byId('quoteform');
  if (!estimator || !quote || !window.BainesCalculator) return;

  const type = byId('estimate-type');
  const length = byId('estimate-length');
  const height = byId('estimate-height');
  const result = byId('estimate-result');
  const error = byId('estimate-error');
  const transferError = byId('estimate-transfer-error');
  const area = byId('estimate-area');
  const bricks = byId('estimate-bricks');
  const price = byId('estimate-price');
  const tax = byId('estimate-tax');
  const format = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
  const money = new Intl.NumberFormat('en-GB', {
    style: 'currency', currency: 'GBP', maximumFractionDigits: 0
  });
  let lastResult;
  let lastTransfer;

  function clearResult() {
    lastResult = undefined;
    result.hidden = true;
    error.textContent = '';
    transferError.textContent = '';
  }

  function priceRange(estimate) {
    return money.format(estimate.low) + '–' + money.format(estimate.high);
  }

  estimator.addEventListener('input', clearResult);
  estimator.addEventListener('change', clearResult);
  estimator.addEventListener('reset', clearResult);
  estimator.addEventListener('submit', event => {
    event.preventDefault();
    clearResult();
    const calculated = window.BainesCalculator.calculate({
      type: type.value, length: length.value, height: height.value
    }, window.BAINES_RATES);

    if (!calculated.ok) {
      error.textContent = 'Enter a length from 0.1 to 100 metres and a height from 0.1 to 3 metres. For measurements outside those ranges, tell me about your project in the quote form.';
      (length.validity.valid ? height : length).focus();
      return;
    }

    lastResult = calculated;
    area.textContent = format.format(calculated.area) + ' m² of wall area';
    bricks.textContent = calculated.bricks === null
      ? 'Repointing area, measured on one face.'
      : 'Approx. ' + format.format(calculated.bricks) + ' standard bricks before waste.';
    price.textContent = calculated.price
      ? 'Estimated labour ' + priceRange(calculated.price)
      : 'Send me these measurements for a free labour-only quote.';
    tax.textContent = calculated.price?.vatLabel || '';
    tax.hidden = !calculated.price;
    result.hidden = false;
    area.focus();
  });

  byId('estimate-use').addEventListener('click', () => {
    if (!lastResult) return;

    const { service, measure, details, name } = quote.elements;
    const estimate = lastResult;
    const dimensions = estimate.length + ' m long × ' + estimate.height + ' m high (' + format.format(estimate.area) + ' m²)';
    const summary = [
      'Calculator details: ' + estimate.label + '. ' + dimensions + '.',
      estimate.bricks === null ? '' : 'Approx. ' + estimate.bricks + ' bricks before waste.',
      estimate.price ? 'Indicative labour estimate ' + priceRange(estimate.price) + ' (' + estimate.price.vatLabel + '). Labour price to be confirmed.' : 'Labour price to be confirmed.'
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
  byId('estimate-fields').disabled = false;
})();
