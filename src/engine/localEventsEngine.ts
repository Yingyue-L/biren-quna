import { CURATED_LOCAL_EVENTS, detectSeasonContext } from '../data/localEvents';
import { callLLMDirect, runLiveWebSearchDirect } from './aiClient';
import { screenPostsAgainstSoftAds } from './xhsGuideEngine';
import { AISettings, EventCategory, LocalEventItem, ScreenedPost } from '../types/travel';

export interface LocalEventsResult {
  city: string;
  date: string;
  seasonLabel: string;
  seasonEmoji: string;
  events: LocalEventItem[];
  mode: 'curated' | 'live_ai';
  screeningStats: {
    totalScanned: number;
    filteredAds: number;
    keptClean: number;
  };
  screenedPosts: ScreenedPost[];
}

export function buildCityEventDeepLinks(city: string, date: string) {
  const season = detectSeasonContext(date);
  const shortDate = date.slice(5).replace('-', '月') + '日';
  return {
    xhsEventSearch: `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(
      `${city} ${season.searchKeyword} 活动 真实 避雷`
    )}`,
    damai: `https://search.damai.cn/search.htm?keyword=${encodeURIComponent(`${city}`)}`,
    showstart: `https://www.showstart.com/event/list?keyword=${encodeURIComponent(`${city}`)}`,
    amapMarket: `https://uri.amap.com/search?keyword=${encodeURIComponent(
      `${city} 美术馆 市集 展览`
    )}`,
    bingLiveSearch: `https://cn.bing.com/search?q=${encodeURIComponent(
      `${city} ${shortDate} ${season.searchKeyword} 活动`
    )}`,
  };
}

/**
 * Instant zero-key curated local events lookup (with automatic seasonal ranking
 * and smart fallback cards for any arbitrary Chinese city).
 */
export function getCuratedLocalEvents(
  cityInput: string,
  date: string,
  category: EventCategory
): LocalEventsResult {
  const city = cityInput.trim() || '杭州';
  const season = detectSeasonContext(date);

  const matched = CURATED_LOCAL_EVENTS.filter(
    (e) => e.city === city || city.includes(e.city) || e.city.includes(city)
  );

  let pool: LocalEventItem[];
  if (matched.length > 0) {
    pool = [...matched].sort((a, b) => {
      const aSeasonal = a.seasonTags?.includes(season.id) ? 1 : 0;
      const bSeasonal = b.seasonTags?.includes(season.id) ? 1 : 0;
      return bSeasonal - aSeasonal;
    });
  } else {
    // Graceful curated template for arbitrary city not in curated list yet
    pool = [
      {
        id: `tpl-${city}-market`,
        city,
        title: `${city} · ${season.label}热门市集与文化创意园（错峰雷达）`,
        category: 'holiday_market',
        dateLabel: `${date.slice(5)} 14:30–21:00`,
        venue: `${city}核心文创园 / 历史老街区`,
        district: `${city}市区`,
        crowdLevel: 'medium',
        crowdTip: '节日 18:30 后主商圈人流量激增，建议 15:00 提前入场并选文创园替代巨型商场中庭',
        price: '多为免费入园',
        highlight: `已为你准备好一键直达按钮：可点上方「全网实时搜 ${city} 今日活动」或直接打开小红书/大麦核对精确场次。`,
        honestWarning: '未配置联网搜索 Key 时仅展示通用避挤策略；配好 DeepSeek + 博查/Tavily 或 Gemini 联网即可直接抓取今日具体活动名称与时间。',
        bookingTip: '点击下方「高德搜附近」或上方大麦/秀动直达查今日精准排期。',
        amapQuery: `${city} 创意园 市集`,
        tags: [season.label, '错峰策略'],
        source: 'curated',
      },
      {
        id: `tpl-${city}-museum`,
        city,
        title: `${city}省/市级美术馆与博物馆 · 当期免费特展`,
        category: 'exhibition',
        dateLabel: `${date.slice(5)} 09:00–17:00（周一闭馆）`,
        venue: `${city}博物馆 / 美术馆`,
        district: `${city}市区`,
        crowdLevel: 'low',
        crowdTip: '室内恒温且比商圈安静太多，是节日避挤高审美最稳妥方案',
        price: '免费（公众号预约）',
        highlight: '无论晴雨冷暖都不翻车，看完展顺路逛周边老街咖啡馆极其舒服。',
        honestWarning: '热门省级博物馆需提前 1–3 天约票；约不到时优先改去同城美术馆或大学博物馆，基本不排队。',
        bookingTip: '微信搜当地博物馆/美术馆官方公众号预约。',
        amapQuery: `${city} 美术馆`,
        tags: ['室内避寒', '免费高质', '不踩雷'],
        source: 'curated',
      },
      {
        id: `tpl-${city}-live`,
        city,
        title: `${city} · 今晚 Livehouse / 爵士酒吧 / 脱口秀专场`,
        category: 'music_stage',
        dateLabel: `${date.slice(5)} 19:30–23:00`,
        venue: `${city}口碑 Livehouse / 喜剧剧场`,
        district: `${city}核心夜生活区`,
        crowdLevel: 'medium',
        crowdTip: '直接买座票或提前半小时进场，彻底告别户外冷风和无聊压马路',
        price: '¥88–¥180',
        highlight: '节日夜晚和朋友听一场现场演出或看场线下脱口秀，比挤网红餐厅排 2 小时队快乐太多。',
        honestWarning: '节日当天热门场次极易售罄，请先点下方大麦/秀动直达核对余票。',
        bookingTip: '点击上方大麦网 / 秀动直达链接即可看今晚全部场次。',
        amapQuery: `${city} Livehouse`,
        tags: ['节日夜生活', '室内演出', '约朋友首选'],
        source: 'curated',
      },
    ];
  }

  const filtered = category === 'all' ? pool : pool.filter((e) => e.category === category);

  return {
    city,
    date,
    seasonLabel: season.label,
    seasonEmoji: season.emoji,
    events: filtered,
    mode: 'curated',
    screeningStats: { totalScanned: 0, filteredAds: 0, keptClean: 0 },
    screenedPosts: [],
  };
}

function extractJson<T>(raw: string): T {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('AI 未返回标准活动列表 JSON');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as T;
}

/**
 * Live web search + soft-ad screening + DeepSeek/Gemini extraction for real-time local events!
 */
export async function searchLiveLocalEvents(params: {
  city: string;
  date: string;
  category: EventCategory;
  customInterest: string;
  settings: AISettings;
  onProgress?: (msg: string) => void;
}): Promise<LocalEventsResult> {
  const { city, date, category, customInterest, settings, onProgress } = params;
  const season = detectSeasonContext(date);
  const year = date.slice(0, 4);
  const monthDay = `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`;

  const canSearch = settings.searchProvider === 'bocha' || settings.searchProvider === 'tavily';
  const useGeminiGrounding =
    settings.provider === 'gemini' && settings.searchProvider === 'gemini_grounding';

  const rawCollected: { title: string; content: string; url?: string; sourceLabel: string }[] = [];

  if (canSearch) {
    onProgress?.(`正在联网搜寻 ${city} ${monthDay}（${season.label}）线下活动、市集、展览与避雷评价…`);
    const snippets = await runLiveWebSearchDirect(
      [
        `${city} ${year}年${monthDay} ${season.searchKeyword} 活动 市集 展览 演出 ${customInterest}`.trim(),
        `${city} ${season.searchKeyword} 小红书 活动 推荐 避雷 排队 真实体验`,
      ],
      settings
    );
    for (const s of snippets) {
      rawCollected.push({
        title: s.title,
        content: s.snippet,
        url: s.url,
        sourceLabel: s.url.includes('xiaohongshu.com') ? '小红书公开收录' : '实时全网活动源',
      });
    }
  }

  onProgress?.(`正在对 ${rawCollected.length} 条活动资讯做去软广过滤…`);
  const screenedPosts = screenPostsAgainstSoftAds(rawCollected);
  const kept = screenedPosts.filter((p) => p.kept);
  const filteredAds = screenedPosts.length - kept.length;

  onProgress?.(`正在用 ${settings.model || 'AI'} 整理 ${city} ${monthDay} 可直接出发的高质感活动清单…`);

  const contextBlock =
    kept.length > 0
      ? kept
          .slice(0, 8)
          .map((p, i) => `[信息${i + 1} · ${p.sourceLabel}]\n标题：${p.title}\n摘要：${p.content}\n链接：${p.url || ''}`)
          .join('\n\n')
      : '（暂无额外外部检索片段，请结合该城市真实知名美术馆、文创园、Livehouse 与该节令常设高口碑活动客观推荐，禁止编造虚假地点，不确定的具体票价/场次请明确提示以官方小程序当日排期为准。）';

  const systemPrompt = `你是「避人去哪 OffPeak」城市活动去软广雷达。
请基于提供的真实检索资讯和城市客观地理文化事实，为用户挑出 5 个值得去的线下活动/去处，严格过滤掉“纯卖高价劣质门票的网红水市集”和软广。
必须严格返回合法 JSON：
{
  "events": [
    {
      "id": "ev-1",
      "title": "活动或场地名称",
      "category": "holiday_market | exhibition | music_stage | outdoor_chill | craft_food",
      "dateLabel": "精确时间段（例如 12/25 14:00–21:30）",
      "venue": "精确场馆/街区名",
      "district": "所在城区",
      "crowdLevel": "low | medium | high",
      "crowdTip": "具体几点去能避开人海",
      "price": "免费 / 早鸟¥XX / 需预约",
      "highlight": "一句大白话亮点",
      "honestWarning": "诚实劝退点（冷、停车难、排队或偏贵）",
      "bookingTip": "怎么买票或预约（公众号/大麦/秀动/直接去）",
      "amapQuery": "高德地图精准导航名",
      "tags": ["标签1", "标签2"],
      "sourceUrl": "如有对应真实网页URL则填，否则留空"
    }
  ]
}`;

  const userPrompt = `请搜寻并整理「${city}」在「${date}（${monthDay} · ${season.label}）」可以去玩的线下活动：
- 偏好类型：${category === 'all' ? '市集亮灯、美术馆展、Live演出、冷门户外、微醺手作多元搭配' : category}
- 补充想法：${customInterest || '不想人挤人、拒绝纯拍照假市集、有真实氛围'}
- 系统已自动剔除 ${filteredAds} 条疑似软广推广帖。

真实检索参考：
${contextBlock}`;

  const { content, groundingSources } = await callLLMDirect(settings, systemPrompt, userPrompt);
  const parsed = extractJson<{ events: any[] }>(content);
  if (!Array.isArray(parsed.events) || parsed.events.length === 0) {
    throw new Error('AI 未返回有效活动列表');
  }

  const finalScreened = [...screenedPosts];
  if (useGeminiGrounding && groundingSources.length > 0) {
    groundingSources.forEach((s, i) => {
      if (!finalScreened.some((p) => p.url === s.url)) {
        finalScreened.push({
          id: `ev-g-${i + 1}`,
          title: s.title,
          content: 'Gemini Google Search 实时检索来源',
          url: s.url,
          sourceLabel: 'Google 实时联网',
          adScore: 12,
          kept: true,
          matchedHits: [],
        });
      }
    });
  }

  const validCategories = ['holiday_market', 'exhibition', 'music_stage', 'outdoor_chill', 'craft_food'];
  const events: LocalEventItem[] = parsed.events.slice(0, 6).map((e, i) => ({
    id: String(e.id || `live-ev-${i + 1}`),
    city,
    title: String(e.title || '本地精选活动'),
    category: validCategories.includes(e.category) ? e.category : 'holiday_market',
    dateLabel: String(e.dateLabel || `${date.slice(5)} 全天`),
    venue: String(e.venue || `${city}市区`),
    district: String(e.district || city),
    crowdLevel: ['low', 'medium', 'high'].includes(e.crowdLevel) ? e.crowdLevel : 'medium',
    crowdTip: String(e.crowdTip || '建议避开晚间 19 点主高峰'),
    price: String(e.price || '以现场/小程序为准'),
    highlight: String(e.highlight || ''),
    honestWarning: String(e.honestWarning || '出行前建议核实当日开放状态'),
    bookingTip: String(e.bookingTip || '现场入场或关注场馆官方公众号'),
    amapQuery: String(e.amapQuery || `${city} ${e.venue || e.title}`),
    tags: Array.isArray(e.tags) ? e.tags.slice(0, 3) : [season.label],
    source: 'live_ai',
    sourceUrl: typeof e.sourceUrl === 'string' && e.sourceUrl.startsWith('http') ? e.sourceUrl : undefined,
  }));

  const keptTotal = finalScreened.filter((p) => p.kept).length;
  return {
    city,
    date,
    seasonLabel: season.label,
    seasonEmoji: season.emoji,
    events,
    mode: 'live_ai',
    screeningStats: {
      totalScanned: finalScreened.length,
      filteredAds: finalScreened.length - keptTotal,
      keptClean: keptTotal,
    },
    screenedPosts: finalScreened,
  };
}

export function buildWechatEventInvite(event: LocalEventItem, date: string): string {
  return [
    `✨ 约不约？${date.slice(5)} 去「${event.city} · ${event.title}」`,
    `🕒 时间：${event.dateLabel}`,
    `📍 地点：${event.district} · ${event.venue}`,
    `💰 费用：${event.price}`,
    `💡 亮点：${event.highlight}`,
    `🛡️ 避挤贴士：${event.crowdTip}`,
    `⚠️ 提前排雷：${event.honestWarning}`,
    `🗺️ 高德直达：https://uri.amap.com/search?keyword=${encodeURIComponent(event.amapQuery)}`,
  ].join('\n');
}
