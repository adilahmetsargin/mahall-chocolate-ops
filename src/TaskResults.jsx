import React from 'react';
import { useI18n } from './i18n.jsx';
import { dollars } from './Catalog.jsx';

export default function TaskResults({ marketPlan, creative }) {
  const { t, locale } = useI18n();
  return <>
    {marketPlan && <article className="draft">
      <span className="eyebrow">{t("MARKET & SALES")}</span><h3>{t("{count} units to prepare", { count: marketPlan.totalToMake })}</h3>
      <div className="market-table" tabIndex={0} role="region" aria-label={t("Market prep table")}>
        <table>
          <thead><tr><th>{t("Product")}</th><th>{t("Stock")}</th><th>{t("Target")}</th><th>{t("To prepare")}</th><th>{t("Retail")}</th><th>{t("Unit cost")}</th><th>{t("Gross margin")}</th></tr></thead>
          <tbody>{marketPlan.items.map((item) => <tr key={item.id}>
            <th scope="row">{t(item.name)} · {item.grams} g</th><td>{item.stock}</td><td>{item.target}</td><td>{item.make}</td>
            <td>{dollars(item.priceCents, locale)}</td><td>{dollars(item.unitCostCents, locale)}</td><td>{item.margin === null ? '—' : new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(item.margin / 100)}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <p className="muted">{t("Unit cost includes the product and its packaging. To factor in market fees, labor, and overhead, include them in the product cost.")}</p>
      <ul>{marketPlan.checklist.map((item) => <li key={item}>{t(item)}</li>)}</ul>
    </article>}
    {creative && <article className="draft">
      <span className="eyebrow">{t("BRAND & CREATIVE")}</span><h3>{creative.title}</h3>
      <p>{creative.framing}</p><blockquote>{creative.copy}</blockquote>
      <ol>{creative.calendar.map(([when, action]) => <li key={when}><strong>{when}</strong><span>{action}</span></li>)}</ol>
    </article>}
  </>;
}
