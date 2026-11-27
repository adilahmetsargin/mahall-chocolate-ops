import React, { useState } from 'react';

const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'USD' });
export const dollars = (cents) => money.format(cents / 100);
const fields = [
  ['stock', 'Hazır stok', false],
  ['target', 'Pazar hedefi', false],
  ['costCents', 'Ürün maliyeti (USD)', true],
  ['packagingCents', 'Ambalaj maliyeti (USD)', true],
  ['priceCents', 'Satış fiyatı (USD)', true],
];

function ProductEditor({ product, onSave }) {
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
      setFeedback('Kaydedildi.');
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setSaving(false);
    }
  }

  return <form className="catalog-card" onSubmit={save}>
    <strong>{product.name} · {product.grams} g</strong>
    <fieldset disabled={saving}>
      <label className="catalog-name">Ürün adı<input name="name" defaultValue={product.name} maxLength={80} required /></label>
      {fields.map(([key, title, isMoney]) => <label key={key}>{title}
        <input name={key} type="number" defaultValue={product[key] / (isMoney ? 100 : 1)} min="0"
          max={isMoney ? 1000 : 100000} step={isMoney ? '.01' : '1'} required />
      </label>)}
    </fieldset>
    <div className="form-row"><button className="primary" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Ürünü kaydet'}</button><span role="status">{feedback}</span></div>
  </form>;
}

export default function Catalog({ products, onSave }) {
  return <section id="catalog" className="panel catalog-panel">
    <h2>Ürün kataloğu</h2>
    <p className="muted">Başlangıç değerleri örnektir. Pazar planı için kendi stok, hedef ve maliyet değerlerini gir.</p>
    <div className="catalog-grid">
      {products.map((product) => <ProductEditor key={product.id} product={product} onSave={onSave} />)}
    </div>
  </section>;
}
