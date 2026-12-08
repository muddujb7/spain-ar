// منتخب إسبانيا — Autonomous Auto-Pilot Engine (Node.js 20+, Zero Dependencies)
import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://muddujb7.github.io/spain-ar').replace(/\/$/, '');
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const SEFUTBOL_YT_CHANNEL = 'UCJ2F8qpzHRk3RdJZ4YXLbxQ';

const SQUAD_NAMES = [
  'أوناي سيمون', 'دافيد رايا', 'جوان غارسيا', 'باو كوبارسي', 'إيميرك لابورتي',
  'دين هويسين', 'مارك كوكوريلا', 'بيدرو بورو', 'مارك بوبيل', 'مارتن زوبيميندي',
  'بيدري', 'فابيان رويز', 'ميكيل ميرينو', 'أليكس باينا', 'فيرمين لوبيز',
  'بابلو باريوس', 'مارك روكا', 'لامين يامال', 'نيكو ويليامز', 'ميكيل أويارزابال',
  'فيران توريس', 'ييريمي بينو', 'فيكتور مونيوز', 'رودري', 'داني أولمو', 'غافي', 'كارفاخال'
];

const INJURY_KEYWORDS = ['إصابة', 'مصاب', 'غياب', 'يغيب', 'استبعاد', 'مستبعد', 'lesión', 'lesionado', 'baja', 'descartado'];

function decodeXmlEntities(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]*>?/gm, '').trim();
}

function parseRssItems(xmlText, limit = 8) {
  const items = [];
  const matches = xmlText.match(/<item[\s\S]*?<\/item>/gi) || [];
  for (const block of matches.slice(0, limit)) {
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
  const entries = xmlText.match(/<entry[\s\S]*?<\/entry>/gi) || [];
  for (const block of entries.slice(0, limit)) {
    const id = decodeXmlEntities((block.match(/<yt:videoId>([\s\S]*?)<\/yt:videoId>/i) || [])[1] || '');
    const title = decodeXmlEntities((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
    const published = decodeXmlEntities((block.match(/<published>([\s\S]*?)<\/published>/i) || [])[1] || '');
    if (id && title) {
      const dateStr = published ? new Date(published).toLocaleDateString('ar-IQ', { month: 'short', day: 'numeric' }) : 'SEFutbol';
      vids.push({ id, title, date: dateStr });
    }
  }
  return vids;
}

async function fetchTextSafe(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'SpainAR-AutoPilot/1.0' } });
    return res.ok ? await res.text() : '';
  } catch { return ''; }
}

async function translateSpanishHeadlinesWithGemini(headlines) {
  if (!GEMINI_API_KEY || headlines.length === 0) return headlines;
  try {
    const prompt = `ترجم عناوين الصحافة الإسبانية التالية عن منتخب إسبانيا إلى عربية رياضية احترافية ومختصرة. أعد النتيجة بصيغة JSON Array من النصوص بنفس الترتيب فقط بدون أي شرح:\n${JSON.stringify(headlines.map(h => h.title))}`;
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    if (!res.ok) return headlines;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return headlines;
    const translated = JSON.parse(jsonMatch[0]);
    return headlines.map((h, i) => ({ ...h, title: translated[i] || h.title }));
  } catch { return headlines; }
}

const POS_AR_MAP = { Goalkeeper: 'حارس مرمى', Defender: 'مدافع', Midfielder: 'وسط', Forward: 'مهاجم' };

async function syncSpainSquadCallup(existingSquad) {
  const endpoints = [
    'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.nations/teams/164/roster',
    'https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/teams/164/roster'
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'SpainAR-AutoPilot/1.0' } });
      if (!res.ok) continue;
      const json = await res.json();
      const athletes = Array.isArray(json.athletes) ? json.athletes : [];
      if (athletes.length < 15) continue;
      const mapped = athletes.slice(0, 26).map((a, idx) => {
        const enName = a.fullName || a.displayName || '';
        const num = parseInt(a.jersey || String(idx + 1), 10) || (idx + 1);
        const pos = POS_AR_MAP[a.position?.name || a.position?.displayName || 'Midfielder'] || 'وسط';
        const club = a.team?.displayName || 'منتخب إسبانيا';
        const photo = a.headshot?.href || '';
        const existing = (existingSquad || []).find(p => p.num === num || (enName && p.enName === enName));
        return {
          id: existing?.id || ('p' + (a.id || (Date.now() + idx))), num,
          name: existing?.name || enName, enName, pos: existing?.pos || pos,
          club: existing?.club || club, photo: photo || existing?.photo || '',
          bio: existing?.bio || `لاعب دولي ضمن القائمة الرسمية المستدعاة لمنتخب إسبانيا الأول (${pos}).`
        };
      });
      if (GEMINI_API_KEY) {
        const untranslated = mapped.filter(p => /^[A-Za-z]/.test(p.name));
        if (untranslated.length > 0) {
          try {
            const prompt = `ترجم أسماء لاعبي منتخب إسبانيا وأنديتهم التالية إلى العربية الرياضية الصحيحة. أعد JSON Array فقط بنفس الترتيب بصيغة [{"name":"...","club":"..."}]:\n${JSON.stringify(untranslated.map(p => ({ name: p.name, club: p.club })))}`;
            const gRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });
            if (gRes.ok) {
              const gData = await gRes.json();
              const m = (gData?.candidates?.[0]?.content?.parts?.[0]?.text || '').match(/\[[\s\S]*\]/);
              if (m) {
                const tr = JSON.parse(m[0]);
                untranslated.forEach((p, i) => { if (tr[i]?.name) p.name = tr[i].name; if (tr[i]?.club) p.club = tr[i].club; });
              }
            }
          } catch {}
        }
      }
      return mapped;
    } catch {}
  }
  return Array.isArray(existingSquad) ? existingSquad : [];
}

async function main() {
  const dataPath = path.resolve('data.json');
  let existingData = {};
  if (fs.existsSync(dataPath)) { try { existingData = JSON.parse(fs.readFileSync(dataPath, 'utf-8')); } catch {} }

  const arRssUrl = 'https://news.google.com/rss/search?q=' + encodeURIComponent('منتخب إسبانيا لكرة القدم OR لويس دي لا فوينتي') + '&hl=ar&gl=SA&ceid=SA:ar';
  const arItems = parseRssItems(await fetchTextSafe(arRssUrl), 10);
  const fetchedNews = arItems.map((item, idx) => {
    const cleanTitle = item.title.replace(/\s-\s[^-]+$/, '').trim();
    const sourceName = ((item.title.match(/\s-\s([^-]+)$/) || [])[1] || 'صحافة رياضية').trim();
    const dateLabel = item.pubDate ? new Date(item.pubDate).toLocaleDateString('ar-IQ', { month: 'short', day: 'numeric' }) : 'تحديث تلقائي';
    const isTransfer = /انتقال|صفقة|رسمياً|يرحل|ينضم|تجديد|ميركاتو|fichaje|traspaso|mercado/i.test(cleanTitle + ' ' + item.desc);
    return {
      id: Date.now() + idx, cat: isTransfer ? 'انتقالات اللاعبين' : 'أخبار المنتخب',
      status: 'published', pinned: false, scheduleTime: '', source: sourceName,
      sourceUrl: item.link, title: cleanTitle, youtube: '',
      body: item.desc && item.desc.length > 40 ? item.desc : `${cleanTitle}\n\nتغطية إخبارية تلقائية من ${sourceName} حول مستجدات المنتخب الإسباني الأول.`,
      date: dateLabel
    };
  });

  const mergedNews = [...(Array.isArray(existingData.news) ? existingData.news : [])];
  for (const n of fetchedNews) { if (!mergedNews.some(x => x.title === n.title)) mergedNews.unshift(n); }
  const finalNews = mergedNews.slice(0, 30);

  const pressFeeds = [
    { paper: 'Marca', url: 'https://e00-marca.uecdn.es/rss/futbol/seleccion.xml' },
    { paper: 'AS', url: 'https://feeds.as.com/mrss-s/pages/as/site/as.com/section/futbol/subsection/seleccion/' }
  ];
  let spanishPress = [];
  for (const pf of pressFeeds) {
    parseRssItems(await fetchTextSafe(pf.url), 3).forEach(p => spanishPress.push({ paper: pf.paper, title: p.title, url: p.link }));
  }
  spanishPress = await translateSpanishHeadlinesWithGemini(spanishPress.slice(0, 6));
  if (spanishPress.length === 0 && Array.isArray(existingData.spanishPress)) spanishPress = existingData.spanishPress;

  let officialVideos = parseYoutubeAtom(await fetchTextSafe(`https://www.youtube.com/feeds/videos.xml?channel_id=${SEFUTBOL_YT_CHANNEL}`), 5);
  if (officialVideos.length === 0 && Array.isArray(existingData.officialVideos)) officialVideos = existingData.officialVideos;

  const matches = Array.isArray(existingData.matches) ? existingData.matches : [];
  let liveTickerOverride = '';
  for (const lg of ['fifa.world', 'uefa.nations', 'fifa.friendly']) {
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${lg}/scoreboard`);
      if (!res.ok) continue;
      const json = await res.json();
      for (const ev of (json.events || [])) {
        const comp = ev.competitions?.[0];
        const spainComp = comp?.competitors?.find(c => c.team?.abbreviation === 'ESP' || (c.team?.displayName || '').toLowerCase().includes('spain'));
        if (!spainComp) continue;
        const oppComp = comp.competitors.find(c => c !== spainComp);
        const state = ev.status?.type?.state;
        const mappedStatus = state === 'in' ? 'live' : (state === 'post' ? 'finished' : 'upcoming');
        const target = matches.find(m => Math.abs(new Date(m.iso).getTime() - new Date(ev.date).getTime()) < 14 * 3600 * 1000);
        if (target) {
          const spScore = parseInt(spainComp.score || '0', 10), opScore = parseInt(oppComp?.score || '0', 10);
          target.status = mappedStatus;
          target.scoreHome = target.home === 'إسبانيا' ? spScore : opScore;
          target.scoreAway = target.home === 'إسبانيا' ? opScore : spScore;
          target.minute = ev.status?.type?.shortDetail || target.minute;
          if (mappedStatus === 'live') liveTickerOverride = `🔴 مباشر الآن: ${target.home} ${target.scoreHome} - ${target.scoreAway} ${target.away} (${target.minute}) • `;
          else if (mappedStatus === 'finished') liveTickerOverride = `🏁 انتهت المباراة: ${target.home} ${target.scoreHome} - ${target.scoreAway} ${target.away} • `;
        }
      }
    } catch {}
  }

  const detectedAbsences = [];
  const allTexts = [...finalNews.slice(0, 15).map(n => `${n.title} ${n.body}`), ...spanishPress.map(p => p.title)];
  for (const player of SQUAD_NAMES) {
    if (allTexts.some(txt => txt.includes(player) && INJURY_KEYWORDS.some(k => txt.includes(k)))) {
      detectedAbsences.push({ player, reason: 'رصد إخباري تلقائي (إصابة/غياب)' });
    }
  }

  const ticker = (liveTickerOverride + finalNews.slice(0, 3).map(n => n.title).join(' • ')).trim() || existingData.ticker || '';
  const syncedSquad = await syncSpainSquadCallup(existingData.squad || []);

  const output = {
    updatedAt: new Date().toISOString(), ticker,
    fifaRanking: existingData.fifaRanking || { rank: 1, points: 1892, updated: 'ديسمبر 2026' },
    groupStandings: existingData.groupStandings || [
      { team: 'إسبانيا', played: 6, pts: 15, gd: '+10', isSpain: true },
      { team: 'إنجلترا', played: 6, pts: 12, gd: '+4', isSpain: false },
      { team: 'كرواتيا', played: 6, pts: 6, gd: '-5', isSpain: false },
      { team: 'التشيك', played: 6, pts: 3, gd: '-9', isSpain: false }
    ],
    officialVideos, spanishPress, autoAbsences: detectedAbsences, squad: syncedSquad, matches, news: finalNews
  };
  fs.writeFileSync(dataPath, JSON.stringify(output, null, 2), 'utf-8');

  const today = new Date().toISOString().split('T')[0];
  let sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`;
  sitemap += `  <url><loc>${SITE_URL}/</loc><lastmod>${today}</lastmod><priority>1.0</priority></url>\n`;
  for (const n of finalNews) sitemap += `  <url><loc>${SITE_URL}/?news=${n.id}</loc><lastmod>${today}</lastmod><priority>0.8</priority></url>\n`;
  sitemap += `</urlset>\n`;
  fs.writeFileSync(path.resolve('sitemap.xml'), sitemap, 'utf-8');
  console.log(`Auto-Pilot complete: ${finalNews.length} news, ${spanishPress.length} press, ${officialVideos.length} videos.`);
}

main();
