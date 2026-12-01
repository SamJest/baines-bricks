/* Patrick must approve actual customer-facing labour rates and VAT treatment before enabling prices. */
window.BAINES_RATES = {
  enabled: false,
  vatLabel: '', // e.g. 'All estimates include VAT' or 'No VAT charged' ONLY if confirmed.
  types: {
    single: {low: null, high: null},
    double: {low: null, high: null},
    repoint: {low: null, high: null}
  }
};
