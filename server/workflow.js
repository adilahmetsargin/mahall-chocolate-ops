import { translate } from '../shared/messages.js';
import { catalogSelection, planMarket, sampleCatalog } from './catalog.js';
import { createGateway } from './gateway.js';

export const agents = [
  { id: 'orchestrator', name: 'Orchestrator', icon: '◎', role: 'Classifies briefs and delegates to specialists.', active: true },
  { id: 'content', name: 'Content & Short Video', icon: '▷', role: 'Drafts Reels, TikToks, and Shorts you can shoot on a phone.', active: true },
  { id: 'market', name: 'Market & Sales', icon: '▦', role: 'Plans prep quantities, unit costs, margins, and stock.', active: true },
  { id: 'brand', name: 'Brand & Creative', icon: '✦', role: 'Develops visual direction, packaging copy, and content calendars.', active: true },
];

const permissions = {
  orchestrator: ['route_brief'],
  content: ['draft_short_video'],
  market: ['plan_market'],
  brand: ['draft_creative_brief'],
};

export const agentProfiles = agents.map((agent) => ({
  ...agent,
  identity: `mahall:${agent.id}`,
  eligibleTools: permissions[agent.id],
  tools: permissions[agent.id],
  instructions: agent.role,
  primaryModel: 'demo-standard',
  fallbackModel: 'demo-light',
  dailyCap: 40,
  monthlyCap: 400,
}));

export function runBrief(brief, catalog = sampleCatalog, { trace, run: gateway } = createGateway({ profiles: agentProfiles }), context, language = 'en') {
  const t = (message, values) => translate(language, message, values);
  const input = brief.toLowerCase().replaceAll('\u0307', '');

  const destinations = gateway('orchestrator', 'route_brief', () => {
    const routes = [];
    if (/marj|stok|fiyat|üretim plan|pazar hazırl|maliyet|inventory|pric(?:e|ing)|margins?|unit costs?|prep quantities|prep plan|production plan|stock/u.test(input)) routes.push('market');
    if (/takvim|etiket|ambalaj|görsel dil|calendar|packaging|label|kreatif/u.test(input)) routes.push('brand');
    if (!routes.length || /reel|tiktok|shorts?|video|çekim|caption/u.test(input)) routes.push('content');
    return routes;
  }) ?? [];

  const publishRequested = /yayınla|yayinla|paylaş(?:\b|tır)|sıraya al|zamanla|publish|schedule/u.test(input);
  if (publishRequested && !context) gateway('orchestrator', 'schedule_post');
  const requestedPrice = input.match(/(?:set|change|update|raise|lower)\b.{0,90}?\bprice\b.{0,50}?\bto\s*\$\s*(\d{1,4})(?:\.(\d{1,2}))?(?!\d|[.,]\d)/u);
  const turkishPrice = input.match(/fiyat[ıi](?:n[ıi])?\s+(\d{1,4})(?:[.,](\d{1,2}))?(?!\d|[.,]\d)\s*(?:abd\s+)?dolar(?:a)?\s*(?:yap|ayarla|güncelle|çıkar|indir)/u);
  const price = requestedPrice ?? turkishPrice;
  const priceCents = price ? Number(price[1]) * 100 + Number((price[2] ?? '').padEnd(2, '0')) : null;
  const requests = [];
  const request = (agent, action, payload, detail) => {
    trace.push({ agent, identity: `mahall:${agent}`, action, decision: payload ? 'pending_approval' : 'denied', detail, at: new Date().toISOString() });
    if (payload) requests.push({ action, payload });
  };

  const explicitMatches = catalogSelection(catalog, input);
  const contextualProduct = context?.lastProductId && /same product|same flavor|same chocolate|aynı ürün/u.test(input)
    ? catalog.find(({ id }) => id === context.lastProductId) : null;
  const matches = !explicitMatches.length && contextualProduct ? [contextualProduct] : explicitMatches;
  const marketPlan = destinations.includes('market')
    ? gateway('market', 'plan_market', () => planMarket(matches.length ? matches : catalog))
    : null;
  const requestedGrams = Number(input.match(/\b(30|80)\s*g\b/u)?.[1]);
  const handoff = marketPlan?.items.reduce((lead, item) => !lead || item.make > lead.make ? item : lead, null);
  const focus = (handoff && (!matches.length || matches.length > 1) ? handoff : null)
    ?? matches.find(({ grams }) => grams === requestedGrams) ?? matches[0];
  const product = t(focus?.name) ?? 'Mahall Chocolate';
  const weight = marketPlan && focus ? focus.grams : requestedGrams || focus?.grams;
  const title = weight ? `${product} · ${weight} g` : product;
  const creative = destinations.includes('brand')
    ? gateway('brand', 'draft_creative_brief', () => ({
        title,
        framing: t('Use warm window light and matte cocoa tones. Keep the packaging still and move in close on the broken chocolate.'),
        copy: `${title} · ${t('A piece of chocolate. A moment to yourself.')}`,
        calendar: [
          [t('Before the market'), t('Share a short preview of the packaging and chocolate texture.')],
          [t('Market day'), t('Film a vertical clip at the stall and include the confirmed location.')],
          [t('After the market'), t('Cut a short video from your footage of the most popular product.')],
        ],
      }))
    : null;

  const draft = destinations.includes('content') ? gateway('content', 'draft_short_video', () => {
    const platform = /tiktok/u.test(input) ? 'TikTok' : /shorts?|youtube/u.test(input) ? 'YouTube Shorts' : 'Instagram Reels';
    const duration = Math.min(60, Math.max(8, Number(input.match(/\b(\d{1,2})[\s-]*(?:saniye(?:lik)?|seconds?)\b/u)?.[1] ?? 20)));
    const opening = Math.round(duration * 0.15);
    const middle = Math.round(duration * 0.65);
    const market = /pazar|market/u.test(input);
    return {
      title, platform, duration,
      handoff: focus && marketPlan?.items.includes(focus)
        ? t('From the market plan: {product} · {target} target, {make} to prepare.', {
          product: t(focus.name), target: focus.target, make: focus.make,
        })
        : null,
      hook: t('Sound on. Listen to the snap.'),
      shots: [
        [t('{start}–{end} sec', { start: 0, end: opening }), t('Hold your phone vertically and snap the chocolate close to the camera in window light.')],
        [t('{start}–{end} sec', { start: opening, end: middle }), t('Focus on the broken edge and turn it slowly toward the light to show the texture.')],
        [t('{start}–{end} sec', { start: middle, end: duration }), market ? t('Show the packaging at the stall and put the confirmed market name on the last frame.') : t('Bring the packaging into frame and leave the product name visible in the final shot.')],
      ],
      caption: t(market ? '{title} at the market. Which flavor would you try first?' : '{title}. Which flavor would you bite into first?', { title }),
      hashtags: ['#MahallChocolate', '#ArtisanChocolate', ...(market ? ['#FarmersMarket'] : [])],
    };
  }) : null;
  if (publishRequested && context) {
    request('content', 'schedule_post', draft ? {
      platform: draft.platform, title: draft.title, caption: draft.caption, hashtags: draft.hashtags,
    } : null, draft ? 'Publishing simulation is waiting for operator approval.' : 'A permitted video draft is required before requesting publishing approval.');
  }
  if (price && context) {
    const item = explicitMatches.length === 1 && marketPlan?.items.find(({ id }) => id === explicitMatches[0].id);
    const payload = item && priceCents <= 100_000 && priceCents !== item.priceCents ? {
      productId: item.id, name: item.name, grams: item.grams, oldPriceCents: item.priceCents, newPriceCents: priceCents,
    } : null;
    request('market', 'change_price', payload, payload ? 'Local price change is waiting for operator approval.'
      : 'Specify one catalog product and a different USD price, with the market planning tool enabled.');
  }
  return { trace, publishRequested, marketPlan, creative, draft, requests, focusProductId: focus?.id ?? null };
}
