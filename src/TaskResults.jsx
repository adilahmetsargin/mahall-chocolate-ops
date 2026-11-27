import React from 'react';
import { dollars } from './Catalog.jsx';

export default function TaskResults({ marketPlan, creative }) {
  return <>
    {marketPlan && <article className="draft">
      <span className="eyebrow">PAZAR & SATIŞ</span><h3>{marketPlan.totalToMake} adet hazırlanacak</h3>
      <div className="market-table" tabIndex={0} role="region" aria-label="Pazar hazırlık tablosu">
        <table>
          <thead><tr><th>Ürün</th><th>Stok</th><th>Hedef</th><th>Hazırla</th><th>Satış</th><th>Birim maliyet</th><th>Brüt marj</th></tr></thead>
          <tbody>{marketPlan.items.map((item) => <tr key={item.id}>
            <th scope="row">{item.name} · {item.grams} g</th><td>{item.stock}</td><td>{item.target}</td><td>{item.make}</td>
            <td>{dollars(item.priceCents)}</td><td>{dollars(item.unitCostCents)}</td><td>{item.margin === null ? '—' : `% ${item.margin}`}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p className="muted">Birim maliyet ürün ve ambalajı içerir. Pazar ücreti, işçilik ve diğer giderler ürün maliyetine girildiğinde hesaba yansır.</p>
      <ul>{marketPlan.checklist.map((item) => <li key={item}>{item}</li>)}</ul>
    </article>}
    {creative && <article className="draft">
      <span className="eyebrow">MARKA & KREATİF</span><h3>{creative.title}</h3>
      <p>{creative.framing}</p><blockquote>{creative.copy}</blockquote>
      <ol>{creative.calendar.map(([when, action]) => <li key={when}><strong>{when}</strong><span>{action}</span></li>)}</ol>
    </article>}
  </>;
}
