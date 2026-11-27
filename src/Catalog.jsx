import React, { useState } from 'react';
import { useI18n } from './i18n.jsx';

export const dollars = (cents, locale) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(cents / 100);
const fields = [
  ['stock', 'Units in stock', false],
  ['target', 'Market target', false],
  ['costCents', 'Product cost (USD)', true],
  ['packagingCents', 'Packaging cost (USD)', true],
  ['priceCents', 'Retail price (USD)', true],
];

function ProductEditor({ product, onSave }) {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  async function save(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const update = { name: data.get('name') };
    for (const [key, , isMoney] of fields) {
      update[key] = Math.round(Number(data.get(key)) * (isMoney ? 100 : 1));
    }
    setSaving(true);
    setFeedback('');
    try {
      await onSave(product.id, update);
      setFeedback('Saved.');
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <form className="catalog-card" onSubmit={save}>
    <strong>{t(product.name)} · {product.grams} g</strong>
    <fieldset disabled={saving}>
      <label className="catalog-name">{t("Product name")}<input name="name" defaultValue={product.name} maxLength={80} required /></label>
      {fields.map(([key, title, isMoney]) => <label key={key}>{t(title)}
        <input key={product[key]} name={key} type="number" defaultValue={product[key] / (isMoney ? 100 : 1)} min="0"
          max={isMoney ? 1000 : 100000} step={isMoney ? '.01' : '1'} required />
      </label>)}
    </fieldset>
    <div className="form-row"><button className="primary" disabled={saving}>{saving ? t('Saving…') : t('Save product')}</button><span role="status">{t(feedback)}</span></div>
  </form>;
}

export default function Catalog({ products, onSave }) {
  const { t } = useI18n();
  return <section id="catalog" className="panel catalog-panel">
    <h2>{t("Product catalog")}</h2>
    <p className="muted">{t("The catalog starts with sample values. Enter your own stock, targets, and costs to plan a market run.")}</p>
    <div className="catalog-grid">
      {products.map((product) => <ProductEditor key={product.id} product={product} onSave={onSave} />)}
    </div>
  </section>;
}
