import { catalogSelection, planMarket, sampleCatalog } from './catalog.js';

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

export const agentProfiles = agents.map((agent) => ({ ...agent, tools: permissions[agent.id] }));

export function runBrief(brief, catalog = sampleCatalog) {
  const input = brief.toLowerCase().replaceAll('\u0307', '');
  const trace = [];
  const record = (agent, action, decision, detail) => {
    trace.push({ agent, action, decision, detail, at: new Date().toISOString() });
  };
  const gateway = (agent, action, run) => {
    if (!permissions[agent]?.includes(action)) {
      record(agent, action, 'denied', 'The agent profile does not allow this operation.');
      return;
    }
    record(agent, action, 'allowed', 'Demo provider · local operation');
    return run();
  };

  const destinations = gateway('orchestrator', 'route_brief', () => {
    const routes = [];
    if (/marj|stok|fiyat|üretim plan|pazar hazırl|maliyet|inventory|pricing|margins?|unit costs?|prep quantities|prep plan|production plan|stock/u.test(input)) routes.push('market');
    if (/takvim|etiket|ambalaj|görsel dil|calendar|packaging|label|kreatif/u.test(input)) routes.push('brand');
    if (!routes.length || /reel|tiktok|shorts?|video|çekim|caption/u.test(input)) routes.push('content');
    return routes;
  });

  const publishRequested = /yayınla|yayinla|paylaş\b|sıraya al|zamanla|publish|schedule/u.test(input);
  if (publishRequested) gateway('orchestrator', 'schedule_post');

  const matches = catalogSelection(catalog, input);
  const marketPlan = destinations.includes('market')
    ? gateway('market', 'plan_market', () => planMarket(matches.length ? matches : catalog))
    : null;
  const requestedGrams = Number(input.match(/\b(30|80)\s*g\b/u)?.[1]);
  const handoff = marketPlan?.items.reduce((lead, item) => !lead || item.make > lead.make ? item : lead, null);
  const focus = (handoff && (!matches.length || matches.length > 1) ? handoff : null)
    ?? matches.find(({ grams }) => grams === requestedGrams) ?? matches[0];
  const product = focus?.name ?? 'Mahall Chocolate';
  const weight = marketPlan && focus ? focus.grams : requestedGrams || focus?.grams;
  const title = weight ? `${product} · ${weight} g` : product;
  const creative = destinations.includes('brand')
    ? gateway('brand', 'draft_creative_brief', () => ({
        title,
        framing: 'Use warm window light and matte cocoa tones. Keep the packaging still and move in close on the broken chocolate.',
        copy: `${title} · A piece of chocolate. A moment to yourself.`,
        calendar: [
          ['Before the market', 'Share a short preview of the packaging and chocolate texture.'],
          ['Market day', 'Film a vertical clip at the stall and include the confirmed location.'],
          ['After the market', 'Cut a short video from your footage of the most popular product.'],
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
        ? `From the market plan: ${focus.name} · ${focus.target} target, ${focus.make} to prepare.`
        : null,
      hook: `Sound on. Listen to the snap.`,
      shots: [
        [`0–${opening} sec`, 'Hold your phone vertically and snap the chocolate close to the camera in window light.'],
        [`${opening}–${middle} sec`, 'Focus on the broken edge and turn it slowly toward the light to show the texture.'],
        [`${middle}–${duration} sec`, market ? 'Show the packaging at the stall and put the confirmed market name on the last frame.' : 'Bring the packaging into frame and leave the product name visible in the final shot.'],
      ],
      caption: market ? `${title} at the market. Which flavor would you try first?` : `${title}. Which flavor would you bite into first?`,
      hashtags: ['#MahallChocolate', '#ArtisanChocolate', ...(market ? ['#FarmersMarket'] : [])],
    };
  }) : null;
  return { trace, publishRequested, marketPlan, creative, draft };
}
