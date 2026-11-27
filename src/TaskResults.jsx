import React from 'react';
import { dollars } from './Catalog.jsx';

export default function TaskResults({ marketPlan, creative }) {
  return <>
    {marketPlan && <article className="draft">
      <span className="eyebrow">MARKET &amp; SALES</span><h3>{marketPlan.totalToMake} units to prepare</h3>
      <div className="market-table" tabIndex={0} role="region" aria-label="Market prep table">
        <table>
          <thead><tr><th>Product</th><th>Stock</th><th>Target</th><th>To prepare</th><th>Retail</th><th>Unit cost</th><th>Gross margin</th></tr></thead>
          <tbody>{marketPlan.items.map((item) => <tr key={item.id}>
            <th scope="row">{item.name} · {item.grams} g</th><td>{item.stock}</td><td>{item.target}</td><td>{item.make}</td>
            <td>{dollars(item.priceCents)}</td><td>{dollars(item.unitCostCents)}</td><td>{item.margin === null ? '—' : `${item.margin}%`}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p className="muted">Unit cost includes the product and its packaging. To factor in market fees, labor, and overhead, include them in the product cost.</p>
      <ul>{marketPlan.checklist.map((item) => <li key={item}>{item}</li>)}</ul>
    </article>}
    {creative && <article className="draft">
      <span className="eyebrow">BRAND &amp; CREATIVE</span><h3>{creative.title}</h3>
      <p>{creative.framing}</p><blockquote>{creative.copy}</blockquote>
      <ol>{creative.calendar.map(([when, action]) => <li key={when}><strong>{when}</strong><span>{action}</span></li>)}</ol>
    </article>}
  </>;
}
