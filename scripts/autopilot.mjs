import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://muddujb7.github.io/spain-ar').replace(/\/$/, '');
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const SEFUTBOL_YT_CHANNEL = 'UCJ2F8qpzHRk3RdJZ4YXLbxQ';

const SQUAD_ENTITIES = [
  { ar: 'أوناي سيمون', aliases: ['أوناي سيمون', 'Unai Simón', 'Unai Simon'] },
  { ar: 'دافيد رايا', aliases: ['دافيد رايا', 'ديفيد رايا', 'David Raya', 'Raya'] },
  { ar: 'جوان غارسيا', aliases: ['جوان غارسيا', 'Joan García', 'Joan Garcia'] },
  { ar: 'باو كوبارسي', aliases: ['باو كوبارسي', 'كوبارسي', 'Pau Cubarsí', 'Cubarsí', 'Cubarsi'] },
  { ar: 'إيميرك لابورتي', aliases: ['إيميرك لابورتي', 'لابورت', 'Aymeric Laporte', 'Laporte'] },
  { ar: 'دين هويسين', aliases: ['دين هويسين', 'هويسين', 'Dean Huijsen', 'Huijsen'] },
  { ar: 'مارك كوكوريلا', aliases: ['مارك كوكوريلا', 'كوكوريا', 'Marc Cucurella', 'Cucurella'] },
  { ar: 'بيدرو بورو', aliases: ['بيدرو بورو', 'Pedro Porro', 'Porro'] },
  { ar: 'مارك بوبيل', aliases: ['مارك بوبيل', 'Marc Pubill', 'Pubill'] },
  { ar: 'مارتن زوبيميندي', aliases: ['مارتن زوبيميندي', 'زوبيميندي', 'Martín Zubimendi', 'Zubimendi'] },
  { ar: 'بيدري', aliases: ['بيدري', 'Pedri'] },
  { ar: 'فابيان رويز', aliases: ['فابيان رويز', 'Fabián Ruiz', 'Fabian Ruiz'] },
  { ar: 'ميكيل ميرينو', aliases: ['ميكيل ميرينو', 'ميرينو', 'Mikel Merino', 'Merino'] },
  { ar: 'أليكس باينا', aliases: ['أليكس باينا', 'باينا', 'Álex Baena', 'Alex Baena', 'Baena'] },
  { ar: 'فيرمين لوبيز', aliases: ['فيرمين لوبيز', 'Fermín López', 'Fermin Lopez'] },
  { ar: 'بابلو باريوس', aliases: ['بابلو باريوس', 'Pablo Barrios', 'Barrios'] },
  { ar: 'مارك روكا', aliases: ['مارك روكا', 'Marc Roca'] },
  { ar: 'لامين يامال', aliases: ['لامين يامال', 'يامال', 'Lamine Yamal', 'Yamal'] },
  { ar: 'نيكو ويليامز', aliases: ['نيكو ويليامز', 'نيكو ويليامس', 'Nico Williams'] },
  { ar: 'ميكيل أويارزابال', aliases: ['ميكيل أويارزابال', 'أويارزابال', 'Mikel Oyarzabal', 'Oyarzabal'] },
  { ar: 'فيران توريس', aliases: ['فيران توريس', 'Ferran Torres'] },
  { ar: 'ييريمي بينو', aliases: ['ييريمي بينو', 'Yéremy Pino', 'Yeremy Pino'] },
  { ar: 'فيكتور مونيوز', aliases: ['فيكتور مونيوز', 'Víctor Muñoz', 'Victor Munoz'] },
  { ar: 'رودري', aliases: ['رودري', 'Rodri'] },
  { ar: 'داني أولمو', aliases: ['داني أولمو', 'أولمو', 'Dani Olmo', 'Olmo'] },
  { ar: 'غافي', aliases: ['غافي', 'جافي', 'Gavi'] },
  { ar: 'كارفاخال', aliases: ['كارفاخال', 'داني كارفاخال', 'Carvajal'] }
];

const INJURY_KEYWORDS = [
  'إصابة', 'مصاب', 'غياب', 'يغيب', 'استبعاد', 'مستبعد', 'أصيب',
  'lesión', 'lesion', 'lesionado', 'baja', 'descartado', 'injury', 'injured', 'ruled out'
];

const TEAM_AR_MAP = {
  Spain: 'إسبانيا',
  France: 'فرنسا',
  England: 'إنجلترا',
  Croatia: 'كرواتيا',
  Czechia: 'التشيك',
  'Czech Republic': 'التشيك',
  Argentina: 'الأرجنتين',
  'Saudi Arabia': 'السعودية',
  Egypt: 'مصر',
  Serbia: 'صربيا',
  Italy: 'إيطاليا',
  Germany: 'ألمانيا',
  Portugal: 'البرتغال',
  Brazil: 'البرازيل',
  Netherlands: 'هولندا',
  Belgium: 'بلجيكا',
  Uruguay: 'أوروغواي',
  'Cape Verde': 'الرأس الأخضر',
  'Cape Verde Islands': 'الرأس الأخضر',
  Morocco: 'المغرب',
  Switzerland: 'سويسرا',
  Denmark: 'الدنمارك'
};

function decodeXmlEntities(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;|&mdash;|&#8211;|&#8212;/g, '-')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTitleForDedup(title = '') {
  return title
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isDuplicateNews(candidateTitle, existingList) {
  const norm = normalizeTitleForDedup(candidateTitle);
  const words = new Set(norm.split(' ').filter((w) => w.length >= 3));
  for (const item of existingList) {
    const exNorm = normalizeTitleForDedup(item.title || '');
    if (exNorm === norm) return true;
    if (words.size >= 4) {
      const exWords = new Set(exNorm.split(' ').filter((w) => w.length >= 3));
      let overlap = 0;
      for (const w of words) if (exWords.has(w)) overlap++;
      const ratio = overlap / Math.min(words.size, exWords.size || 1);
      if (ratio >= 0.72) return true;
    }
  }
  return false;
}

function parseRssItems(xmlText, limit = 8) {
  const items = [];
  for (const block of (xmlText.match(/<item[\s\S]*?<\/item>/gi) || []).slice(0, limit)) {
    const title = decodeXmlEntities((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const link = decodeXmlEntities((block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
    const desc = decodeXmlEntities((block.match(/<description[^>]*>([\s\S]*?)<\/description>/i) || [])[1] || '');
    const pubDate = decodeXmlEntities((block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || [])[1] || '');
    if (title) items.push({ title, link, desc, pubDate });
  }
  return items;
}

function parseYoutubeAtom(xmlText, limit = 6) {
  const vids = [];
  for (const block of (xmlText.match(/<entry[\s\S]*?<\/entry>/gi) || []).slice(0, limit)) {
    const id = decodeXmlEntities((block.match(/<yt:videoId>([\s\S]*?)<\/yt:videoId>/i) || [])[1] || '');
    const title = decodeXmlEntities((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const published = decodeXmlEntities((block.match(/<published>([\s\S]*?)<\/published>/i) || [])[1] || '');
    if (id && title) {
      const dateStr = published
        ? new Date(published).toLocaleDateString('ar-IQ', { month: 'short', day: 'numeric' })
        : 'SEFutbol';
      vids.push({ id, title, date: dateStr });
    }
  }
  return vids;
}

async function fetchTextSafe(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'SpainAR-AutoPilot/1.1' } });
    return res.ok ? await res.text() : '';
  } catch {
    return '';
  }
}

async function callGeminiJson(prompt) {
  if (!GEMINI_API_KEY) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const m = raw.match(/\[[\s\S]*\]/);
    return m ? JSON.parse(m[0]) : null;
  } catch {
    return null;
  }
}

async function translateSpanishHeadlinesWithGemini(headlines) {
  if (!GEMINI_API_KEY || headlines.length === 0) return headlines;
  const prompt = `ترجم عناوين الصحافة الإسبانية التالية عن منتخب إسبانيا إلى عربية رياضية احترافية ومختصرة. أعد النتيجة بصيغة JSON Array من النصوص بنفس الترتيب فقط بدون أي شرح:\n${JSON.stringify(headlines.map((h) => h.title))}`;
  const translated = await callGeminiJson(prompt);
  if (!Array.isArray(translated)) return headlines;
  return headlines.map((h, i) => ({ ...h, title: translated[i] || h.title }));
}

async function enrichNewsBodiesWithGemini(newsItems) {
  if (!GEMINI_API_KEY || newsItems.length === 0) return newsItems;
  const targets = newsItems.slice(0, 6);
  const prompt = `اكتب ملخصاً صحفياً عربياً احترافياً من جملتين لكل خبر من الأخبار التالية حول منتخب إسبانيا دون اختلاق تفاصيل غير موجودة في العنوان. أعد النتيجة بصيغة JSON Array بنفس الترتيب فقط:\n${JSON.stringify(targets.map((n) => ({ title: n.title, source: n.source })))}`;
  const summaries = await callGeminiJson(prompt);
  if (!Array.isArray(summaries)) return newsItems;
  return newsItems.map((n, i) => (i < targets.length && summaries[i] ? { ...n, body: summaries[i] } : n));
}

const POS_AR_MAP = { Goalkeeper: 'حارس مرمى', Defender: 'مدافع', Midfielder: 'وسط', Forward: 'مهاجم' };

async function syncSpainSquadCallup(existingSquad) {
  for (const url of [
    'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.nations/teams/164/roster',
    'https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/teams/164/roster'
  ]) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'SpainAR-AutoPilot/1.1' } });
      if (!res.ok) continue;
      const json = await res.json();
      const athletes = Array.isArray(json.athletes) ? json.athletes : [];
      if (athletes.length < 15) continue;
      return athletes.slice(0, 26).map((a, idx) => {
        const enName = a.fullName || a.displayName || '';
        const num = parseInt(a.jersey || String(idx + 1), 10) || idx + 1;
        const pos = POS_AR_MAP[a.position?.name || a.position?.displayName || 'Midfielder'] || 'وسط';
        const existing = (existingSquad || []).find((p) => p.num === num || (enName && p.enName === enName));
        return {
          id: existing?.id || 'p' + (a.id || Date.now() + idx),
          num,
          name: existing?.name || enName,
          enName,
          pos: existing?.pos || pos,
          club: existing?.club || a.team?.displayName || 'منتخب إسبانيا',
          photo: a.headshot?.href || existing?.photo || '',
          bio: existing?.bio || `لاعب دولي ضمن القائمة الرسمية المستدعاة لمنتخب إسبانيا الأول (${pos}).`
        };
      });
    } catch {}
  }
  return Array.isArray(existingSquad) ? existingSquad : [];
}

function toArabicTeamName(enName = '') {
  return TEAM_AR_MAP[enName] || enName;
}

async function syncSpainMatches(existingMatches) {
  const matches = Array.isArray(existingMatches) ? existingMatches.map((m) => ({ ...m })) : [];
  const leagues = [
    { slug: 'fifa.world', label: 'كأس العالم' },
    { slug: 'uefa.nations', label: 'دوري الأمم الأوروبية' },
    { slug: 'fifa.friendly', label: 'مباراة ودية دولية' }
  ];

  // 1. Pull upcoming & recent matches from Spain team schedule
  for (const lg of leagues) {
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.slug}/teams/164/schedule`, {
        headers: { 'User-Agent': 'SpainAR-AutoPilot/1.1' }
      });
      if (!res.ok) continue;
      const json = await res.json();
      for (const ev of json.events || []) {
        const comp = ev.competitions?.[0];
        if (!comp?.competitors || comp.competitors.length < 2) continue;
        const homeComp = comp.competitors.find((c) => c.homeAway === 'home') || comp.competitors[0];
        const awayComp = comp.competitors.find((c) => c.homeAway === 'away') || comp.competitors[1];
        const state = comp.status?.type?.state || ev.status?.type?.state;
        const mappedStatus = state === 'in' ? 'live' : state === 'post' ? 'finished' : 'upcoming';
        const evTime = new Date(ev.date).getTime();
        if (Number.isNaN(evTime)) continue;

        const scoreHome = parseInt(homeComp.score?.value ?? homeComp.score ?? '0', 10) || 0;
        const scoreAway = parseInt(awayComp.score?.value ?? awayComp.score ?? '0', 10) || 0;
        const minute = comp.status?.type?.shortDetail || '';
        const existing = matches.find((m) => Math.abs(new Date(m.iso).getTime() - evTime) < 14 * 3600 * 1000);

        if (existing) {
          existing.status = mappedStatus;
          existing.scoreHome = scoreHome;
          existing.scoreAway = scoreAway;
          existing.minute = minute || existing.minute || '';
          if (!existing.competition) existing.competition = lg.label;
        } else {
          // Only auto-add upcoming matches or recent finished matches (last 180 days)
          const daysAgo = (Date.now() - evTime) / (1000 * 3600 * 24);
          if (mappedStatus === 'upcoming' || daysAgo <= 180) {
            matches.push({
              id: `espn_${ev.id}`,
              home: toArabicTeamName(homeComp.team?.displayName || homeComp.team?.shortDisplayName || 'إسبانيا'),
              away: toArabicTeamName(awayComp.team?.displayName || awayComp.team?.shortDisplayName || 'منافس'),
              iso: ev.date,
              status: mappedStatus,
              scoreHome,
              scoreAway,
              minute,
              competition: lg.label
            });
          }
        }
      }
    } catch {}
  }

  // 2. Check live scoreboards for real-time match updates
  let liveTickerOverride = '';
  for (const lg of leagues) {
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg.slug}/scoreboard`);
      if (!res.ok) continue;
      const json = await res.json();
      for (const ev of json.events || []) {
        const comp = ev.competitions?.[0];
        const spainComp = comp?.competitors?.find(
          (c) => c.team?.abbreviation === 'ESP' || (c.team?.displayName || '').toLowerCase().includes('spain')
        );
        if (!spainComp) continue;
        const oppComp = comp.competitors.find((c) => c !== spainComp);
        const state = ev.status?.type?.state;
        const mappedStatus = state === 'in' ? 'live' : state === 'post' ? 'finished' : 'upcoming';
        const target = matches.find((m) => Math.abs(new Date(m.iso).getTime() - new Date(ev.date).getTime()) < 14 * 3600 * 1000);
        if (target) {
          const spScore = parseInt(spainComp.score || '0', 10);
          const opScore = parseInt(oppComp?.score || '0', 10);
          target.status = mappedStatus;
          target.scoreHome = target.home === 'إسبانيا' ? spScore : opScore;
          target.scoreAway = target.home === 'إسبانيا' ? opScore : spScore;
          target.minute = ev.status?.type?.shortDetail || target.minute;
          if (mappedStatus === 'live') {
            liveTickerOverride = `🔴 مباشر الآن: ${target.home} ${target.scoreHome} - ${target.scoreAway} ${target.away} (${target.minute}) • `;
          } else if (mappedStatus === 'finished') {
            liveTickerOverride = `🏁 انتهت المباراة: ${target.home} ${target.scoreHome} - ${target.scoreAway} ${target.away} • `;
          }
        }
      }
    } catch {}
  }

  // Sort: live first, then upcoming (soonest first), then recent finished (newest first)
  matches.sort((a, b) => {
    const rank = { live: 0, upcoming: 1, finished: 2 };
    const ra = rank[a.status] ?? 1;
    const rb = rank[b.status] ?? 1;
    if (ra !== rb) return ra - rb;
    const ta = new Date(a.iso).getTime();
    const tb = new Date(b.iso).getTime();
    return a.status === 'finished' ? tb - ta : ta - tb;
  });

  return { matches: matches.slice(0, 12), liveTickerOverride };
}

async function main() {
  const dataPath = path.resolve('data.json');
  let existingData = {};
  if (fs.existsSync(dataPath)) {
    try {
      existingData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
    } catch {}
  }

  const arRssUrl =
    'https://news.google.com/rss/search?q=' +
    encodeURIComponent('منتخب إسبانيا لكرة القدم OR لويس دي لا فوينتي') +
    '&hl=ar&gl=SA&ceid=SA:ar';

  const rawFetched = parseRssItems(await fetchTextSafe(arRssUrl), 12).map((item, idx) => {
    const cleanTitle = item.title.replace(/\s-\s[^-]+$/, '').trim();
    const sourceName = ((item.title.match(/\s-\s([^-]+)$/) || [])[1] || 'صحافة رياضية').trim();
    const dateLabel = item.pubDate
      ? new Date(item.pubDate).toLocaleDateString('ar-IQ', { month: 'short', day: 'numeric' })
      : 'تحديث تلقائي';
    const isTransfer = /انتقال|صفقة|رسمياً|يرحل|ينضم|تجديد|ميركاتو|fichaje|traspaso|mercado/i.test(
      cleanTitle + ' ' + item.desc
    );
    let cleanDesc = item.desc.replace(new RegExp(`${sourceName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '').trim();
    if (!cleanDesc || cleanDesc === cleanTitle || cleanDesc.length < 40) {
      cleanDesc = `${cleanTitle} — متابعة إخبارية عبر ${sourceName} حول آخر مستجدات المنتخب الإسباني الأول.`;
    }
    return {
      id: Date.now() + idx,
      cat: isTransfer ? 'انتقالات اللاعبين' : 'أخبار المنتخب',
      status: 'published',
      pinned: false,
      scheduleTime: '',
      source: sourceName,
      sourceUrl: item.link,
      title: cleanTitle,
      youtube: '',
      body: cleanDesc,
      date: dateLabel
    };
  });

  const mergedNews = [...(Array.isArray(existingData.news) ? existingData.news : [])];
  const brandNew = [];
  for (const n of rawFetched) {
    if (!isDuplicateNews(n.title, mergedNews)) {
      brandNew.push(n);
    }
  }
  const enrichedNew = await enrichNewsBodiesWithGemini(brandNew);
  for (let i = enrichedNew.length - 1; i >= 0; i--) {
    mergedNews.unshift(enrichedNew[i]);
  }
  const finalNews = mergedNews.slice(0, 30);

  let spanishPress = [];
  for (const pf of [
    { paper: 'Marca', url: 'https://e00-marca.uecdn.es/rss/futbol/seleccion.xml' },
    { paper: 'AS', url: 'https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/seleccion/' }
  ]) {
    parseRssItems(await fetchTextSafe(pf.url), 3).forEach((p) =>
      spanishPress.push({ paper: pf.paper, title: p.title, url: p.link })
    );
  }
  spanishPress = await translateSpanishHeadlinesWithGemini(spanishPress.slice(0, 6));
  if (spanishPress.length === 0 && Array.isArray(existingData.spanishPress)) {
    spanishPress = existingData.spanishPress;
  }

  let officialVideos = parseYoutubeAtom(
    await fetchTextSafe(`https://www.youtube.com/feeds/videos.xml?channel_id=${SEFUTBOL_YT_CHANNEL}`),
    5
  );
  if (officialVideos.length === 0 && Array.isArray(existingData.officialVideos)) {
    officialVideos = existingData.officialVideos;
  }

  const { matches, liveTickerOverride } = await syncSpainMatches(existingData.matches);

  const detectedAbsences = [];
  const allTexts = [
    ...finalNews.slice(0, 15).map((n) => `${n.title} ${n.body}`),
    ...spanishPress.map((p) => p.title)
  ];
  for (const player of SQUAD_ENTITIES) {
    const matched = allTexts.some(
      (txt) =>
        player.aliases.some((alias) => txt.toLowerCase().includes(alias.toLowerCase())) &&
        INJURY_KEYWORDS.some((k) => txt.toLowerCase().includes(k.toLowerCase()))
    );
    if (matched) {
      detectedAbsences.push({ player: player.ar, reason: 'رصد إخباري تلقائي (إصابة/غياب)' });
    }
  }

  const ticker =
    (liveTickerOverride + finalNews.slice(0, 3).map((n) => n.title).join(' • ')).trim() ||
    existingData.ticker ||
    '';
  const syncedSquad = await syncSpainSquadCallup(existingData.squad || []);

  const nextPayload = {
    updatedAt: existingData.updatedAt || new Date().toISOString(),
    ticker,
    fifaRanking: existingData.fifaRanking || { rank: 1, points: 1892, updated: 'ديسمبر 2026' },
    groupStandings: existingData.groupStandings || [
      { team: 'إسبانيا', played: 6, pts: 15, gd: '+10', isSpain: true },
      { team: 'إنجلترا', played: 6, pts: 12, gd: '+4', isSpain: false },
      { team: 'كرواتيا', played: 6, pts: 6, gd: '-5', isSpain: false },
      { team: 'التشيك', played: 6, pts: 3, gd: '-9', isSpain: false }
    ],
    officialVideos,
    spanishPress,
    autoAbsences: detectedAbsences,
    squad: syncedSquad,
    matches,
    news: finalNews
  };

  // Only bump updatedAt if actual content changed (avoids noisy empty commits every 30 min)
  const prevComparable = JSON.stringify({ ...existingData, updatedAt: '' });
  const nextComparable = JSON.stringify({ ...nextPayload, updatedAt: '' });
  if (prevComparable !== nextComparable) {
    nextPayload.updatedAt = new Date().toISOString();
    fs.writeFileSync(dataPath, JSON.stringify(nextPayload, null, 2), 'utf-8');

    const today = new Date().toISOString().split('T')[0];
    let sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
    sitemap += `  <url><loc>${SITE_URL}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>\n`;
    for (const n of finalNews) {
      sitemap += `  <url><loc>${SITE_URL}/?news=${n.id}</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>\n`;
    }
    sitemap += `</urlset>\n`;
    fs.writeFileSync(path.resolve('sitemap.xml'), sitemap, 'utf-8');
    console.log(`Auto-Pilot updated: ${finalNews.length} news, ${matches.length} matches, ${detectedAbsences.length} absences.`);
  } else {
    console.log('Auto-Pilot: no content changes detected, skipping write.');
  }
}

main();
