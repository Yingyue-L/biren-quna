import { analyzeNoteText } from './adDetector';
import { callLLMDirect, runLiveWebSearchDirect } from './aiClient';
import { ALL_DESTINATIONS, HOLIDAY_META } from './scorer';
import { buildBookingPlanForDestination } from '../data/bookingCatalog';
import { addDays, diffDaysInclusive, formatShortDateWithWeekday } from './weatherClient';
import {
  AISettings,
  ExecutableGuide,
  HolidayType,
  OriginCity,
  ScreenedPost,
  TransportPreference,
  WeekendWeatherForecast,
} from '../types/travel';

export interface GuideWorkshopRequest {
  destinationName: string;
  destinationId?: string;
  origin: OriginCity;
  startDate: string;
  endDate: string;
  days: number;
  holidayType: HolidayType;
  transport: TransportPreference;
  weather?: WeekendWeatherForecast | null;
  pastedNotesRaw?: string;
  extraPreference?: string;
}

export const SAMPLE_MIXED_XHS_BATCH = `听劝！周末逃离城市被问爆了的现实版小京都，随手一拍都是大片，原图直出美哭了！！我们住的云栖山居老板人超好，管家超贴心还提供免费接送和免费旅拍，赶紧码住直接抄作业，需要同款民宿定位评论区扣1私信发你！！
---
刚回来泼盆冷水：去之前刷小红书全是滤镜，实际周六中午主街停车堵了40分钟。建议一定早上8点半前到，或者直接把车停在县城老街外围步行进去。景区门口那几家网红竹筒奶茶和所谓野生鱼馆又贵又难吃，别去！
---
实测2天1晚不绕路攻略：高铁下站直接在一嗨租车（提前订120/天），打车往古村走非常难叫回程车。第一天上午逛免费博物馆（建筑很惊艳几乎没人），下午2点进古村往后半段背巷走，彻底甩开游客团。晚上住老城南路连锁舒适酒店只要220，比景区里安静干净。
---
家人们谁懂啊！不火天理难容的宝藏秘境天花板，闭眼冲！纯玩小团无购物，领队超赞包车师傅全程接送，人均只要399赶紧码住！
---
本地人吃饭避雷指南：千万别去主牌坊排队的网红店，往菜市场旁边老巷子走200米，早上去吃现烤葱肉饼和本地豆腐汤只要12块钱。如果下雨，直接把户外爬山换成去老茶馆喝茶或去县级博物馆，体验反而更好。`;

export function splitPastedPosts(raw: string): { title: string; content: string }[] {
  const cleaned = raw.trim();
  if (!cleaned) return [];
  const blocks = cleaned
    .split(/\n\s*---+\s*\n|\n{3,}/)
    .map((b) => b.trim())
    .filter((b) => b.length >= 12);

  return blocks.map((content, idx) => {
    const firstLine = content.split('\n')[0].trim();
    const title = firstLine.length > 26 ? `${firstLine.slice(0, 26)}…` : firstLine || `粘贴笔记 #${idx + 1}`;
    return { title: `手动导入 #${idx + 1} · ${title}`, content };
  });
}

export function screenPostsAgainstSoftAds(
  rawPosts: { title: string; content: string; url?: string; sourceLabel: string }[],
  adThreshold = 52
): ScreenedPost[] {
  return rawPosts.map((post, idx) => {
    const combined = `${post.title}\n${post.content}`;
    const analysis = analyzeNoteText(combined);
    const hits = analysis.matchedSignals.flatMap((s) => s.hits).slice(0, 5);
    const hasHardAdSignal = analysis.matchedSignals.some((s) => s.severity === 'high');
    const isRejected = analysis.adScore >= adThreshold || hasHardAdSignal;

    let rejectReason: string | undefined;
    if (isRejected) {
      if (hasHardAdSignal) {
        rejectReason = `命中高危软广/引流词（${hits.slice(0, 3).join('、')}），疑似民宿/领队推广`;
      } else {
        rejectReason = `软广与滤镜风险分 ${analysis.adScore}/100（${analysis.matchedSignals[0]?.category || '重度营销话术'}）`;
      }
    }

    return {
      id: `post-${idx + 1}`,
      title: post.title,
      content: post.content,
      url: post.url,
      sourceLabel: post.sourceLabel,
      adScore: analysis.adScore,
      kept: !isRejected,
      rejectReason,
      matchedHits: hits,
    };
  });
}

function buildFallbackExecutableGuide(
  req: GuideWorkshopRequest,
  screenedPosts: ScreenedPost[],
  mode: ExecutableGuide['mode']
): ExecutableGuide {
  const matchedCurated =
    (req.destinationId && ALL_DESTINATIONS.find((d) => d.id === req.destinationId)) ||
    ALL_DESTINATIONS.find(
      (d) => d.name.includes(req.destinationName) || req.destinationName.includes(d.name.split('·')[0].trim())
    );

  const days = diffDaysInclusive(req.startDate, req.endDate);
  const nights = Math.max(0, days - 1);
  const isSameDay = days === 1;
  const keptPosts = screenedPosts.filter((p) => p.kept);
  const filteredAds = screenedPosts.length - keptPosts.length;
  const holiday = HOLIDAY_META[req.holidayType];

  const bookingPlan = buildBookingPlanForDestination({
    dest: matchedCurated,
    destinationName: req.destinationName,
    origin: req.origin,
    startDate: req.startDate,
    endDate: req.endDate,
    days,
    holidayPremiumFactor: holiday.premiumFactor,
  });

  const weatherText = req.weather
    ? req.weather.days.length > 0
      ? `${req.weather.headline}（${req.weather.days
          .map((d) => `${d.weekdayLabel}${d.conditionLabel}${d.tempMin}~${d.tempMax}℃`)
          .join(' / ')}）`
      : req.weather.headline
    : undefined;

  const extractedTips = keptPosts
    .map((p) => p.content.replace(/\s+/g, ' ').trim())
    .map((txt) => (txt.length > 90 ? `${txt.slice(0, 90)}…` : txt));

  if (matchedCurated) {
    const access = matchedCurated.accessByOrigin[req.origin] || matchedCurated.fallbackAccess;
    const effectiveHotel = Math.round(
      matchedCurated.metrics.normalHotelPrice +
        Math.max(0, matchedCurated.metrics.holidayHotelPrice - matchedCurated.metrics.normalHotelPrice) *
          holiday.premiumFactor
    );
    const totalPerPerson = Math.round(
      (isSameDay ? 0 : effectiveHotel * nights * 0.5) + matchedCurated.metrics.budgetPerPersonPerDay * days
    );

    const rawDaysPlan = matchedCurated.itinerary.map((day, idx) => ({
      day: day.day,
      dateLabel: formatShortDateWithWeekday(addDays(req.startDate, idx)),
      theme: day.title,
      blocks: day.stops.map((s) => ({
        time: s.time,
        action: s.place,
        spot: s.amapQuery,
        duration: s.duration,
        cost: '按实消费（免或低价门票）',
        exactTip: s.note,
        amapQuery: s.amapQuery,
      })),
    }));

    const daysPlan = isSameDay
      ? [
          {
            day: 1,
            dateLabel: formatShortDateWithWeekday(req.startDate),
            theme: `${rawDaysPlan[0]?.theme || '一日精华慢逛'}（当天往返不赶路）`,
            blocks: [
              ...(rawDaysPlan[0]?.blocks || []).slice(0, 3),
              {
                time: '17:30',
                action: `轻松吃顿地道晚饭 → 前往 ${bookingPlan.inbound.fromStation} 当晚返程`,
                spot: bookingPlan.inbound.fromStation,
                duration: bookingPlan.inbound.duration,
                cost: bookingPlan.inbound.priceEstimate,
                exactTip: bookingPlan.inbound.bookingTip,
                amapQuery: bookingPlan.inbound.fromStation,
              },
            ],
          },
        ]
      : rawDaysPlan;

    // If user picked more days than curated itinerary template, append a relaxed chill day before return
    while (!isSameDay && daysPlan.length < days) {
      const extraDayNum = daysPlan.length + 1;
      daysPlan.push({
        day: extraDayNum,
        dateLabel: formatShortDateWithWeekday(addDays(req.startDate, extraDayNum - 1)),
        theme: '慢节奏发呆补逛 · 从容返程',
        blocks: [
          {
            time: '09:30',
            action: '自然醒慢吃当地早点 + 补逛菜场买手信',
            spot: matchedCurated.stayArea.area,
            duration: '2.5h',
            cost: '约 ¥40',
            exactTip: '不赶早班闹钟，按前一天最喜欢的片区再慢走一遍',
            amapQuery: matchedCurated.name.split('·')[0].trim(),
          },
          {
            time: '14:30',
            action: `启程返还/前往 ${bookingPlan.inbound.fromStation}`,
            spot: bookingPlan.inbound.fromStation,
            duration: bookingPlan.inbound.duration,
            cost: bookingPlan.inbound.priceEstimate,
            exactTip: bookingPlan.inbound.bookingTip,
            amapQuery: bookingPlan.inbound.fromStation,
          },
        ],
      });
    }

    return {
      destinationName: matchedCurated.name,
      origin: req.origin,
      startDate: req.startDate,
      endDate: req.endDate,
      days,
      nights,
      generatedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
      mode,
      weatherSummary: weatherText,
      headline: isSameDay
        ? `已按 ${formatShortDateWithWeekday(req.startDate)} 当天往返（0晚免住宿）配好早去晚回车次与一日精华路线${keptPosts.length > 0 ? `（已踢 ${filteredAds} 篇软广）` : ''}`
        : keptPosts.length > 0
          ? `已剔除 ${filteredAds} 篇软广，按 ${formatShortDateWithWeekday(req.startDate)}–${formatShortDateWithWeekday(req.endDate)} 配好具体车次、2 家实名口碑酒店与逐小时行程`
          : `已按 ${formatShortDateWithWeekday(req.startDate)}–${formatShortDateWithWeekday(req.endDate)} 配好一键订票订房清单与顺路执行手册`,
      totalEstimatedCost: isSameDay
        ? `人均约 ¥${totalPerPerson}–¥${totalPerPerson + 120}（当天往返 0 住宿费，不含往返大交通）`
        : `人均约 ¥${totalPerPerson}–¥${totalPerPerson + 220}（不含往返大交通，按2人拼房 ${nights} 晚估算）`,
      costBreakdown: [
        isSameDay
          ? {
              item: '住宿费用',
              amount: '¥0（当天往返）',
              note: '省下酒店费，轻装背小包出门即可',
            }
          : {
              item: `住宿（${nights} 晚拼房人均）`,
              amount: `约 ¥${Math.round((effectiveHotel / 2) * nights)}`,
              note: `推荐 ${bookingPlan.hotels[0]?.name.slice(0, 22)}，单晚约 ¥${effectiveHotel}`,
            },
        {
          item: '餐饮 + 小吃茶水',
          amount: `约 ¥${Math.round(matchedCurated.metrics.budgetPerPersonPerDay * 0.65 * days)}`,
          note: matchedCurated.localEats.map((e) => e.dish).join(' / ').slice(0, 48),
        },
        {
          item: '本地交通 + 门票杂费',
          amount: `约 ¥${Math.round(matchedCurated.metrics.budgetPerPersonPerDay * 0.35 * days)}`,
          note: access.mode === 'hsr_plus_car' ? '建议出站租车拼车最省心' : '景区多为免费或平价',
        },
      ],
      bookingPlan,
      transitPlan: {
        outbound: `${req.origin}出发约 ${access.durationHours}h：${access.routeNote}`,
        localTransit: bookingPlan.localBookingAction,
        returnTip: `${formatShortDateWithWeekday(req.endDate)} ${bookingPlan.inbound.departWindow} 返程最舒适。`,
      },
      stayRecommendation: isSameDay
        ? {
            area: '当天往返无需订房',
            priceRange: '¥0',
            avoid: '如果玩得兴起临时想留宿一晚，优先住老城舒适连锁，避开景区高价民宿。',
          }
        : {
            area: matchedCurated.stayArea.area,
            priceRange: matchedCurated.stayArea.priceRange,
            avoid: bookingPlan.hotels[0]?.avoidNote || '避开高溢价网红置换民宿。',
          },
      doNotList: [
        ...matchedCurated.avoidTraps,
        ...matchedCurated.cons.slice(0, 2),
        ...extractedTips.slice(0, 2).map((t) => `【实话帖补充核验】${t}`),
      ],
      packingList: [
        '身份证 + 驾照（如需高铁落地租车）',
        req.weather?.severity === 'rain_warning'
          ? '⚠️ 所选日期预报有雨：防风折叠伞 + 防水防滑鞋必带！'
          : '轻便防风外套（山区/海边早晚温差大）',
        '充电宝 + 折叠野餐垫/露营椅（自驾强烈加分）',
        '肠胃常备药 / 晕车贴（走盘山路或吃海鲜生腌备着）',
      ],
      daysPlan,
      rainFallback: matchedCurated.rainPlanB,
      screeningStats: {
        totalScanned: screenedPosts.length,
        filteredAds,
        keptClean: keptPosts.length,
      },
      screenedPosts,
    };
  }

  return {
    destinationName: req.destinationName,
    origin: req.origin,
    startDate: req.startDate,
    endDate: req.endDate,
    days,
    nights,
    generatedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    mode,
    weatherSummary: weatherText,
    headline: `已完成 ${screenedPosts.length} 篇小红书帖去软广筛选，并按 ${req.startDate}–${req.endDate} 生成一键查票订房方案`,
    totalEstimatedCost: '配好 DeepSeek / Gemini API Key 后将按精确车次与实时物价精算',
    costBreakdown: [
      { item: `住宿（${nights} 晚建议）`, amount: '以老城/交通枢纽舒适连锁为基准', note: '溢价超 80% 慎订' },
      { item: '餐饮预算', amount: `人均约 ¥${150 * days}`, note: '避开景区主街，往菜市场和居民区老店走' },
    ],
    bookingPlan,
    transitPlan: {
      outbound: `${formatShortDateWithWeekday(req.startDate)} ${bookingPlan.outbound.departWindow}：${bookingPlan.outbound.fromStation} → ${bookingPlan.outbound.toStation}`,
      localTransit: bookingPlan.localBookingAction,
      returnTip: `${formatShortDateWithWeekday(req.endDate)} ${bookingPlan.inbound.departWindow} 返程。`,
    },
    stayRecommendation: {
      area: `${req.destinationName}本地居民生活区 / 非主景区核心噪杂巷`,
      priceRange: '优先选平季 ¥200–¥350 档位口碑连锁酒店',
      avoid: '避开评论区清一色“老板超贴心/免费旅拍”的网红置换民宿。',
    },
    doNotList:
      extractedTips.length > 0
        ? extractedTips
        : ['填入 DeepSeek Key 后将为你检索并写出精确到班次号与具体口碑酒店的一站式方案。'],
    packingList: ['身份证 / 驾照', '防风外套与轻便雨具', '舒适防滑徒步鞋', '充电宝'],
    daysPlan: Array.from({ length: days }, (_, idx) => ({
      day: idx + 1,
      dateLabel: formatShortDateWithWeekday(addDays(req.startDate, idx)),
      theme: `Day ${idx + 1} · 去广实话提炼要点`,
      blocks:
        extractedTips.length > 0
          ? extractedTips.slice(idx * 2, idx * 2 + 2).map((tip, bIdx) => ({
              time: bIdx === 0 ? '09:30' : '14:30',
              action: `参考真实笔记 #${idx * 2 + bIdx + 1}`,
              spot: req.destinationName,
              duration: '2–3h',
              cost: '按实际支出',
              exactTip: tip,
              amapQuery: req.destinationName,
            }))
          : [
              {
                time: '09:30',
                action: `探索 ${req.destinationName} 核心非商业区`,
                spot: req.destinationName,
                duration: '3h',
                cost: '待确认',
                exactTip: '在右上角填入 DeepSeek Key 并挂载联网搜索或粘贴小红书帖子，即可生成精确到具体酒店与车次的完整方案。',
                amapQuery: req.destinationName,
              },
            ],
    })),
    rainFallback: `如遇降雨，优先转战「${req.destinationName}」当地博物馆、老茶馆与室内美食街。`,
    screeningStats: {
      totalScanned: screenedPosts.length,
      filteredAds,
      keptClean: keptPosts.length,
    },
    screenedPosts,
  };
}

function extractJson<T>(raw: string): T {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('AI 返回内容不是有效 JSON');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as T;
}

export async function runXhsCleanedGuidePipeline(
  req: GuideWorkshopRequest,
  settings: AISettings,
  onProgress?: (stage: string) => void
): Promise<ExecutableGuide> {
  const days = diffDaysInclusive(req.startDate, req.endDate);
  const nights = Math.max(0, days - 1);
  const isSameDay = days === 1;
  const rawCollected: { title: string; content: string; url?: string; sourceLabel: string }[] = [];

  const canRunSearch =
    settings.searchProvider === 'bocha' || settings.searchProvider === 'tavily';

  if (canRunSearch) {
    onProgress?.(`正在公开联网检索「${req.destinationName}」小红书避雷帖、车次与实名酒店口碑…`);
    const year = req.startDate.slice(0, 4);
    const searchResults = await runLiveWebSearchDirect(
      [
        `${req.destinationName} 小红书 避雷 劝退 真实体验 酒店推荐 ${year}`,
        `${req.origin}到${req.destinationName} 高铁 车次 攻略 路线 不排队`,
      ],
      settings
    );
    for (const r of searchResults) {
      const isXhs =
        r.url.includes('xiaohongshu.com') || r.title.includes('小红书') || r.snippet.includes('小红书');
      rawCollected.push({
        title: r.title,
        content: r.snippet,
        url: r.url,
        sourceLabel: isXhs ? '小红书公开收录' : '全网真实讨论',
      });
    }
  }

  if (req.pastedNotesRaw && req.pastedNotesRaw.trim()) {
    const pasted = splitPastedPosts(req.pastedNotesRaw);
    for (const p of pasted) {
      rawCollected.push({
        title: p.title,
        content: p.content,
        sourceLabel: '小红书粘贴帖',
      });
    }
  }

  onProgress?.(`正在对 ${rawCollected.length} 篇笔记执行去软广与防照骗质检…`);
  const screenedPosts = screenPostsAgainstSoftAds(rawCollected);
  const keptPosts = screenedPosts.filter((p) => p.kept);
  const filteredAds = screenedPosts.length - keptPosts.length;

  const hasLLM = Boolean(settings.apiKey.trim());
  const useGeminiGrounding =
    settings.provider === 'gemini' && settings.searchProvider === 'gemini_grounding';

  if (!hasLLM) {
    onProgress?.('正在合成含精确车次、实名酒店与日期天气的执行手册…');
    return buildFallbackExecutableGuide({ ...req, days }, screenedPosts, 'curated_cleaned');
  }

  onProgress?.(
    `已剔除 ${filteredAds} 篇疑似软广，正在调用 ${settings.model || 'AI'} 生成具体车次、实名酒店与逐小时攻略…`
  );

  const matchedCurated =
    (req.destinationId && ALL_DESTINATIONS.find((d) => d.id === req.destinationId)) ||
    ALL_DESTINATIONS.find(
      (d) => d.name.includes(req.destinationName) || req.destinationName.includes(d.name.split('·')[0].trim())
    );
  const fallbackBooking = buildBookingPlanForDestination({
    dest: matchedCurated,
    destinationName: req.destinationName,
    origin: req.origin,
    startDate: req.startDate,
    endDate: req.endDate,
    days,
    holidayPremiumFactor: HOLIDAY_META[req.holidayType].premiumFactor,
  });

  const weatherLine = req.weather
    ? `${req.weather.headline}；具体：${req.weather.days
        .map((d) => `${d.weekdayLabel} ${d.conditionLabel} ${d.tempMin}~${d.tempMax}℃ 降水${d.precipProb}%`)
        .join('，')}`
    : '暂无实时天气，请结合所选日期季节给出穿衣与防雨建议。';

  const cleanPostsContext =
    keptPosts.length > 0
      ? keptPosts
          .slice(0, 8)
          .map(
            (p, i) =>
              `[实话帖${i + 1} · 软广风险仅${p.adScore}分 · ${p.sourceLabel}]\n标题：${p.title}\n内容：${p.content}`
          )
          .join('\n\n')
      : '（无外部粘贴片段，请基于真实铁路站点、主流口碑酒店品牌及地理路线严格编制，禁止杜撰不存在的网红民宿名）';

  const systemPrompt = `你是「避人去哪 OffPeak」一站式懒人出行执行总编。
用户不想再做任何额外查询：你必须只依据通过去软广质检的实话信息，输出精确到【具体高铁/航班站名与推荐黄金发车时段/代表车次】【2家真实可订的口碑实名酒店（1家连锁稳妥 + 1家在地特色）】【逐小时顺路日程】的合法 JSON。
严禁编造虚构酒店或不存在的机场车站；若无法核实当日实时车次号，请在 recommendedCode 中写明「参考 G/D 字头早班直达档（以12306当日为准）」。
严格返回以下 JSON 结构：
{
  "headline": "一句干练总结",
  "totalEstimatedCost": "人均约 ¥XXX–¥XXX（含${nights}晚拼房与餐饮估算）",
  "costBreakdown": [{"item": "项", "amount": "约 ¥XXX", "note": "说明"}],
  "bookingPlan": {
    "outbound": {
      "mode": "hsr",
      "date": "${req.startDate}",
      "departWindow": "07:50–08:40 早班直达",
      "fromStation": "具体出发站/机场",
      "toStation": "具体到达站/机场",
      "recommendedCode": "具体代表车次号或航班时段建议",
      "duration": "约2h15m",
      "priceEstimate": "二等座约¥170",
      "bookingTip": "一句话抢票/选座/接驳贴士",
      "bookingSearchKeyword": "出发地到目的地"
    },
    "inbound": {
      "mode": "hsr",
      "date": "${req.endDate}",
      "departWindow": "15:40–17:20 返程",
      "fromStation": "具体返程站",
      "toStation": "具体返回站",
      "recommendedCode": "返程推荐班次档",
      "duration": "约2h15m",
      "priceEstimate": "二等座约¥170",
      "bookingTip": "返程贴士",
      "bookingSearchKeyword": "目的地到出发地"
    },
    "hotels": [
      {
        "tier": "steady",
        "tierLabel": "首选省心 · 连锁标准",
        "name": "真实可订的具体酒店名称（如全季/亚朵/维也纳具体片区店）",
        "area": "具体片区",
        "roomType": "推荐房型",
        "pricePerNight": "¥240–¥320/晚",
        "whyPick": "为什么直接订这家",
        "avoidNote": "避开哪类网红坑房",
        "amapQuery": "酒店精确搜索名"
      },
      {
        "tier": "character",
        "tierLabel": "特色备选 · 在地静谧",
        "name": "真实可订的特色酒店或口碑片区民宿",
        "area": "具体片区",
        "roomType": "推荐房型",
        "pricePerNight": "¥280–¥420/晚",
        "whyPick": "亮点",
        "avoidNote": "避坑提醒",
        "amapQuery": "搜索名"
      }
    ],
    "localBookingAction": "落地租车/船票/预约的具体下单动作"
  },
  "transitPlan": { "outbound": "去程总结", "localTransit": "当地移动", "returnTip": "返程错峰" },
  "stayRecommendation": { "area": "推荐片区", "priceRange": "价格带", "avoid": "避开区域" },
  "doNotList": ["绝对别踩的坑1", "坑2", "坑3"],
  "packingList": ["必带物品1", "物品2", "物品3"],
  "daysPlan": [
    {
      "day": 1,
      "dateLabel": "${formatShortDateWithWeekday(req.startDate)}",
      "theme": "当天主题",
      "blocks": [
        {
          "time": "09:00",
          "action": "具体动作",
          "spot": "精确地名",
          "duration": "2h",
          "cost": "免费 / 约¥50",
          "exactTip": "实操细节",
          "amapQuery": "精准高德地名"
        }
      ]
    }
  ],
  "rainFallback": "雨天无缝切换方案"
}`;

  const userPrompt = `请为「${req.destinationName}」生成零二次查询的一站式可执行攻略：
- 出行日期：${
    isSameDay
      ? `${req.startDate}（${formatShortDateWithWeekday(req.startDate)}）当天往返（1 天 0 晚，无需住酒店！bookingPlan.hotels 请返回空数组 []，并安排 08:00 左右出发、18:00–19:30 当晚返程的一日精华闭环）`
      : `${req.startDate}（${formatShortDateWithWeekday(req.startDate)}）出发 → ${req.endDate}（${formatShortDateWithWeekday(req.endDate)}）返程，共 ${days} 天 ${nights} 晚`
  }
- 出发城市：${req.origin}
- 交通偏好：${req.transport === 'hsr' ? '高铁优先' : req.transport === 'drive' ? '自驾优先' : '不限（跨省远距离优先早班直飞）'}
- 天气情况：${weatherLine}
- 额外偏好：${req.extraPreference || '避开人海、不排队、直接告诉我订哪班车哪家酒店'}

以下为已通过去软广过滤的高可信真实帖子（系统已拦截 ${filteredAds} 篇疑似软广）：
${cleanPostsContext}`;

  const { content, groundingSources } = await callLLMDirect(settings, systemPrompt, userPrompt);
  const parsed = extractJson<any>(content);

  const finalScreened = [...screenedPosts];
  if (useGeminiGrounding && groundingSources.length > 0) {
    groundingSources.forEach((src, i) => {
      if (!finalScreened.some((p) => p.url === src.url)) {
        finalScreened.push({
          id: `ground-${i + 1}`,
          title: src.title,
          content: '由 Gemini Google Search Grounding 实时检索并交叉核验的公开网页来源。',
          url: src.url,
          sourceLabel: src.url.includes('xiaohongshu.com') ? '小红书实时收录' : 'Google 实时联网来源',
          adScore: 15,
          kept: true,
          matchedHits: [],
        });
      }
    });
  }

  const totalKept = finalScreened.filter((p) => p.kept).length;
  const totalFiltered = finalScreened.length - totalKept;

  const mergedBookingPlan = {
    outbound: parsed.bookingPlan?.outbound || fallbackBooking.outbound,
    inbound: parsed.bookingPlan?.inbound || fallbackBooking.inbound,
    hotels: isSameDay
      ? []
      : Array.isArray(parsed.bookingPlan?.hotels) && parsed.bookingPlan.hotels.length > 0
        ? parsed.bookingPlan.hotels
        : fallbackBooking.hotels,
    localBookingAction: parsed.bookingPlan?.localBookingAction || fallbackBooking.localBookingAction,
  };

  const daysPlan = Array.isArray(parsed.daysPlan)
    ? parsed.daysPlan.map((d: any, idx: number) => ({
        day: Number(d.day) || idx + 1,
        dateLabel: d.dateLabel || formatShortDateWithWeekday(addDays(req.startDate, idx)),
        theme: String(d.theme || `Day ${idx + 1}`),
        blocks: Array.isArray(d.blocks) ? d.blocks : [],
      }))
    : [];

  return {
    destinationName: req.destinationName,
    origin: req.origin,
    startDate: req.startDate,
    endDate: req.endDate,
    days,
    nights,
    generatedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    mode: canRunSearch || useGeminiGrounding ? 'live_search_ai' : 'pasted_ai',
    weatherSummary: req.weather ? weatherLine : undefined,
    headline: parsed.headline || `${req.destinationName} ${days}天${nights}晚一站式执行手册`,
    totalEstimatedCost: parsed.totalEstimatedCost || '按实估算',
    costBreakdown: Array.isArray(parsed.costBreakdown) ? parsed.costBreakdown : [],
    bookingPlan: mergedBookingPlan,
    transitPlan: parsed.transitPlan || {
      outbound: `${mergedBookingPlan.outbound.fromStation} → ${mergedBookingPlan.outbound.toStation}`,
      localTransit: mergedBookingPlan.localBookingAction,
      returnTip: mergedBookingPlan.inbound.bookingTip,
    },
    stayRecommendation: parsed.stayRecommendation || {
      area: mergedBookingPlan.hotels[0]?.area || '老城核心区',
      priceRange: mergedBookingPlan.hotels[0]?.pricePerNight || '¥220–¥350/晚',
      avoid: mergedBookingPlan.hotels[0]?.avoidNote || '避开高溢价网红民宿',
    },
    doNotList: Array.isArray(parsed.doNotList) ? parsed.doNotList : [],
    packingList: Array.isArray(parsed.packingList) ? parsed.packingList : [],
    daysPlan,
    rainFallback: parsed.rainFallback || '改逛当地博物馆与老茶馆',
    screeningStats: {
      totalScanned: finalScreened.length,
      filteredAds: totalFiltered,
      keptClean: totalKept,
    },
    screenedPosts: finalScreened,
  };
}

export function formatExecutableGuideMarkdown(guide: ExecutableGuide): string {
  const dateTitle =
    guide.days === 1
      ? `${guide.startDate} 当天往返（1天0晚）`
      : `${guide.startDate} 至 ${guide.endDate}（${guide.days}天${guide.nights}晚）`;
  const lines: string[] = [
    `🧭【${guide.destinationName} · ${dateTitle}一站式执行手册】`,
    `📍 ${guide.origin}出发 ｜ 🛡️ 扫描 ${guide.screeningStats.totalScanned} 篇 → 剔除 ${guide.screeningStats.filteredAds} 篇软广 → 采信 ${guide.screeningStats.keptClean} 篇实话`,
  ];
  if (guide.weatherSummary) lines.push(`🌤️ 天气：${guide.weatherSummary}`);
  lines.push(`💰 预估总花费：${guide.totalEstimatedCost}`, '');

  lines.push('🎫 出发前 3 分钟一键订完清单：');
  lines.push(
    `1. 去程（${guide.bookingPlan.outbound.date}）：${guide.bookingPlan.outbound.fromStation} → ${guide.bookingPlan.outbound.toStation}｜${guide.bookingPlan.outbound.departWindow}｜${guide.bookingPlan.outbound.recommendedCode}（${guide.bookingPlan.outbound.priceEstimate}）`
  );
  lines.push(
    `2. 返程（${guide.bookingPlan.inbound.date}）：${guide.bookingPlan.inbound.fromStation} → ${guide.bookingPlan.inbound.toStation}｜${guide.bookingPlan.inbound.departWindow}｜${guide.bookingPlan.inbound.recommendedCode}`
  );
  if (guide.nights === 0 || guide.bookingPlan.hotels.length === 0) {
    lines.push('3. 酒店：当天往返，免住宿费（¥0）');
  } else {
    guide.bookingPlan.hotels.forEach((h, i) => {
      lines.push(
        `3.${i + 1} 酒店【${h.tierLabel}】：${h.name}｜${h.roomType}｜${h.pricePerNight}（${guide.startDate}入住，${guide.endDate}退房）`
      );
    });
  }
  lines.push(`4. 落地预约/租车：${guide.bookingPlan.localBookingAction}`, '');

  lines.push('📅 精确时间轴：');
  for (const d of guide.daysPlan) {
    lines.push(`\nDay ${d.day}（${d.dateLabel}）｜${d.theme}`);
    for (const b of d.blocks) {
      lines.push(`- ${b.time} ${b.action} @ ${b.spot}（${b.duration} · ${b.cost}）`);
      lines.push(`  ↳ 实操：${b.exactTip}`);
    }
  }

  if (guide.doNotList.length > 0) {
    lines.push('\n🚫 绝对别踩的坑（避雷黑名单）：');
    guide.doNotList.forEach((x) => lines.push(`- ${x}`));
  }
  if (guide.packingList.length > 0) {
    lines.push('\n🎒 行前清单：');
    guide.packingList.forEach((x) => lines.push(`- [ ] ${x}`));
  }
  lines.push(`\n☔ 雨天 Plan B：${guide.rainFallback}`);
  return lines.join('\n');
}
