(function (root, factory) {
  const calculator = factory();
  if (typeof module === 'object' && module.exports) module.exports = calculator;
  else root.BainesCalculator = calculator;
})(globalThis, function () {
  const types = {
    'half-bond': { label: 'Half bond', unit: 'm²', service: 'brick-blockwork' },
    'quarter-bond': { label: 'Quarter bond', unit: 'm²', service: 'brick-blockwork' },
    blockwork: { label: 'Blockwork', unit: 'm²', service: 'brick-blockwork' },
    insulation: { label: 'Insulation', unit: 'm²', service: 'brick-blockwork' },
    'tray-dpc': { label: 'Tray DPC', unit: 'm', service: 'brick-blockwork' },
    single: { label: 'Straight garden wall — single brick leaf', bricks: 60, service: 'garden-boundary-walls' },
    double: { label: 'Straight garden wall — double brick leaf', bricks: 120, service: 'garden-boundary-walls' },
    repoint: { label: 'Repointing — one face', service: 'restoration' }
  };

  function calculate(input, config = {}) {
    const type = Object.hasOwn(types, input.type) ? types[input.type] : null;
    if (!type) return { ok: false, field: 'type' };

    let quantity, dimensions;
    if (type.unit) {
      quantity = Number(input.quantity);
      if (!Number.isFinite(quantity) || quantity < 0.01) return { ok: false, field: 'quantity' };
    } else {
      const length = Number(input.length);
      const height = Number(input.height);
      if (!Number.isFinite(length) || length < 0.1 || length > 100) return { ok: false, field: 'length' };
      if (!Number.isFinite(height) || height < 0.1 || height > 3) return { ok: false, field: 'height' };
      dimensions = { length, height };
      quantity = length * height;
    }

    const rate = config.rates?.[input.type];
    const priced = config.enabled === true && Number.isFinite(rate) && rate > 0;
    const pennies = priced ? Math.round((quantity * rate + Number.EPSILON) * 100) : null;
    if (priced && !Number.isSafeInteger(pennies)) return { ok: false, field: 'quantity' };
    return {
      ok: true,
      type: input.type,
      label: type.label,
      quantity,
      unit: type.unit || 'm²',
      dimensions,
      service: type.service,
      bricks: type.bricks ? Math.ceil(quantity * type.bricks - 1e-9) : null,
      price: priced ? { rate, total: pennies / 100, vatLabel: config.vatLabel } : null
    };
  }

  return { calculate, types };
});
