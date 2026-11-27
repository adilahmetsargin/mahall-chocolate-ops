export const sampleCatalog = [
  { id: 'pistachio', name: 'Pistachio Chocolate', grams: 30, stock: 18, target: 40, costCents: 115, packagingCents: 25, priceCents: 400 },
  { id: 'hazelnut', name: 'Hazelnut Chocolate', grams: 80, stock: 8, target: 18, costCents: 265, packagingCents: 45, priceCents: 900 },
  { id: 'almond', name: 'Almond Chocolate', grams: 30, stock: 10, target: 22, costCents: 95, packagingCents: 25, priceCents: 350 },
  { id: 'salted-dark', name: 'Salted Dark Chocolate', grams: 80, stock: 12, target: 24, costCents: 225, packagingCents: 45, priceCents: 800 },
];

const aliases = {
  pistachio: /fıstık|fistik|pistachio/u,
  hazelnut: /fındık|findik|hazelnut/u,
  almond: /badem|almond/u,
  'salted-dark': /tuzlu|bitter|salted|dark/u,
};

export function catalogSelection(catalog, input) {
  return catalog.filter((product) => input.includes(product.name.toLowerCase().replaceAll('\u0307', '')) || aliases[product.id]?.test(input));
}

export function catalogUpdate(current, body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 80) return null;
  const fields = ['stock', 'target', 'costCents', 'packagingCents', 'priceCents'];
  if (!fields.every((field) => Number.isSafeInteger(body[field]) && body[field] >= 0 && body[field] <= 100_000)) return null;
  return { ...current, name, ...Object.fromEntries(fields.map((field) => [field, body[field]])) };
}

export function planMarket(products) {
  const items = products.map((product) => {
    const unitCostCents = product.costCents + product.packagingCents;
    const profitCents = product.priceCents - unitCostCents;
    return {
      ...product,
      make: Math.max(0, product.target - product.stock),
      unitCostCents,
      profitCents,
      margin: product.priceCents === 0 ? null : Math.round(1000 * profitCents / product.priceCents) / 10,
    };
  });
  return {
    items,
    totalToMake: items.reduce((total, item) => total + item.make, 0),
    checklist: ['Set aside enough packaging and labels for the target quantity.', 'Prepare price cards and payment equipment.', 'Count the products and check the transport crates before leaving.'],
  };
}
