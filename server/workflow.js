export const agents = [
  { id: 'orchestrator', name: 'Orkestratör', icon: '◎', role: 'Brief’i sınıflandırır, görevi uzman ajana iletir.', active: true },
  { id: 'content', name: 'İçerik & Kısa Video', icon: '▷', role: 'Telefonla çekilecek Reels, TikTok ve Shorts taslakları.', active: true },
  { id: 'market', name: 'Pazar & Satış', icon: '▦', role: 'Üretim planı, birim maliyet, marj ve stok.', active: false },
  { id: 'brand', name: 'Marka & Kreatif', icon: '✦', role: 'Görsel dil, ambalaj metni ve içerik takvimi.', active: false },
];

const permissions = {
  orchestrator: ['route_brief'],
  content: ['draft_short_video'],
};

const products = [
  [/fıstık|fistik|pistachio/u, 'Antep fıstıklı çikolata'],
  [/fındık|findik|hazelnut/u, 'Fındıklı çikolata'],
  [/badem|almond/u, 'Bademli çikolata'],
  [/tuzlu|bitter|salted|dark/u, 'Tuzlu bitter çikolata'],
];

export function runBrief(brief) {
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
    if (/marj|stok|fiyat|üretim plan|maliyet|inventory|pricing|prep quantities/u.test(input)) routes.push('market');
    if (/takvim|etiket|ambalaj|görsel dil|calendar|packaging|label/u.test(input)) routes.push('brand');
    if (!routes.length || /reel|tiktok|shorts|video|çekim|caption/u.test(input)) routes.push('content');
    return routes;
  });

  const publishRequested = /yayınla|paylaş\b|sıraya al|zamanla|publish|schedule/u.test(input);
  if (publishRequested) gateway('orchestrator', 'schedule_post');

  const deferred = destinations.filter((agent) => agent !== 'content');
  for (const agent of deferred) record(agent, 'delegate', 'deferred', 'Bu uzman sonraki geliştirme adımında devreye girecek.');
  if (!destinations.includes('content')) return { trace, deferred, publishRequested, draft: null };

  const draft = gateway('content', 'draft_short_video', () => {
    const product = products.find(([pattern]) => pattern.test(input))?.[1] ?? 'Mahall Chocolate';
    const weight = input.match(/\b(30|80)\s*g\b/u)?.[1];
    const title = weight ? `${product} · ${weight} g` : product;
    const platform = /tiktok/u.test(input) ? 'TikTok' : /shorts|youtube/u.test(input) ? 'YouTube Shorts' : 'Instagram Reels';
    const duration = Math.min(60, Math.max(8, Number(input.match(/\b(\d{1,2})\s*(?:saniye(?:lik)?|seconds?)\b/u)?.[1] ?? 20)));
    const opening = Math.round(duration * 0.15);
    const middle = Math.round(duration * 0.65);
    const market = /pazar|market/u.test(input);
    return {
      title, platform, duration,
      hook: `Sesi aç. ${product} kırılırken çıkan sesi duy.`,
      shots: [
        [`0–${opening} sn`, 'Telefonu dik tut. Pencere ışığında çikolatayı kameraya yakın kır.'],
        [`${opening}–${middle} sn`, 'Kırık yüzeye netle. Dolguyu ve dokuyu göstermek için parçayı ışığa doğru yavaşça çevir.'],
        [`${middle}–${duration} sn`, market ? 'Pazar tezgâhında ambalajı göster. Son kareye doğrulanmış pazar adını ekle.' : 'Ambalajı kadraja al. Son karede ürün adı kalsın.'],
      ],
      caption: market ? `${title} pazar tezgâhında. İlk hangi çeşidi denersin?` : `${title}. İlk ısırığı hangi çeşitten alırdın?`,
      hashtags: ['#MahallChocolate', '#ArtisanChocolate', ...(market ? ['#FarmersMarket'] : [])],
    };
  });
  return { trace, deferred, publishRequested, draft };
}
