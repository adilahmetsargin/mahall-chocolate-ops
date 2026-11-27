import { catalogSelection, planMarket, sampleCatalog } from './catalog.js';

export const agents = [
  { id: 'orchestrator', name: 'Orkestratör', icon: '◎', role: 'Brief’i sınıflandırır, görevi uzman ajana iletir.', active: true },
  { id: 'content', name: 'İçerik & Kısa Video', icon: '▷', role: 'Telefonla çekilecek Reels, TikTok ve Shorts taslakları.', active: true },
  { id: 'market', name: 'Pazar & Satış', icon: '▦', role: 'Üretim planı, birim maliyet, marj ve stok.', active: true },
  { id: 'brand', name: 'Marka & Kreatif', icon: '✦', role: 'Görsel dil, ambalaj metni ve içerik takvimi.', active: true },
];

const permissions = {
  orchestrator: ['route_brief'],
  content: ['draft_short_video'],
  market: ['plan_market'],
  brand: ['draft_creative_brief'],
};

export const agentProfiles = agents.map((agent) => ({ ...agent, tools: permissions[agent.id] }));

export function runBrief(brief, catalog = sampleCatalog) {
  const input = brief.toLocaleLowerCase('tr');
  const trace = [];
  const record = (agent, action, decision, detail) => {
    trace.push({ agent, action, decision, detail, at: new Date().toISOString() });
  };
  const gateway = (agent, action, run) => {
    if (!permissions[agent]?.includes(action)) {
      record(agent, action, 'denied', 'Bu izin ajan profiline tanımlı değil.');
      return;
    }
    record(agent, action, 'allowed', 'Demo sağlayıcısı · yerel işlem');
    return run();
  };

  const destinations = gateway('orchestrator', 'route_brief', () => {
    const routes = [];
    if (/marj|stok|fiyat|üretim plan|pazar hazırl|maliyet|inventory|pricing|prep quantities/u.test(input)) routes.push('market');
    if (/takvim|etiket|ambalaj|görsel dil|calendar|packaging|label|kreatif/u.test(input)) routes.push('brand');
    if (!routes.length || /reel|tiktok|shorts|video|çekim|caption/u.test(input)) routes.push('content');
    return routes;
  });

  const publishRequested = /yayınla|paylaş\b|sıraya al|zamanla|publish|schedule/u.test(input);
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
        framing: 'Sıcak pencere ışığı ve mat kakao tonları kullan. Ambalajı sabit tutup çikolatanın kırık yüzüne yaklaş.',
        copy: `${title} · Bir parça, bir mola.`,
        calendar: [
          ['Pazardan önce', 'Ambalaj ve ürün dokusunu gösteren kısa bir ön izleme.'],
          ['Pazar günü', 'Tezgâhtan dikey bir video ve doğrulanmış konum bilgisi.'],
          ['Pazar sonrası', 'En çok ilgi gören ürünün gerçek çekimlerinden bir kısa video.'],
        ],
      }))
    : null;

  const draft = destinations.includes('content') ? gateway('content', 'draft_short_video', () => {
    const platform = /tiktok/u.test(input) ? 'TikTok' : /shorts|youtube/u.test(input) ? 'YouTube Shorts' : 'Instagram Reels';
    const duration = Math.min(60, Math.max(8, Number(input.match(/\b(\d{1,2})\s*(?:saniye(?:lik)?|seconds?)\b/u)?.[1] ?? 20)));
    const opening = Math.round(duration * 0.15);
    const middle = Math.round(duration * 0.65);
    const market = /pazar|market/u.test(input);
    return {
      title, platform, duration,
      handoff: focus && marketPlan?.items.includes(focus)
        ? `Pazar planından: ${focus.name} · ${focus.target} hedef, ${focus.make} hazırlanacak.`
        : null,
      hook: `Sesi aç. ${product} kırılırken çıkan sesi duy.`,
      shots: [
        [`0–${opening} sn`, 'Telefonu dik tut. Pencere ışığında çikolatayı kameraya yakın kır.'],
        [`${opening}–${middle} sn`, 'Kırık yüzeye netle. Dolguyu ve dokuyu göstermek için parçayı ışığa doğru yavaşça çevir.'],
        [`${middle}–${duration} sn`, market ? 'Pazar tezgâhında ambalajı göster. Son kareye doğrulanmış pazar adını ekle.' : 'Ambalajı kadraja al. Son karede ürün adı kalsın.'],
      ],
      caption: market ? `${title} pazar tezgâhında. İlk hangi çeşidi denersin?` : `${title}. İlk ısırığı hangi çeşitten alırdın?`,
      hashtags: ['#MahallChocolate', '#ArtisanChocolate', ...(market ? ['#FarmersMarket'] : [])],
    };
  }) : null;
  return { trace, publishRequested, marketPlan, creative, draft };
}
