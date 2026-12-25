import {
  AISettings,
  AdAnalysisResult,
  Destination,
  ScoredDestination,
  SearchFilters,
} from '../types/travel';
import { HOLIDAY_META, VIBE_LABELS } from './scorer';

const STORAGE_KEY = 'biren_quna_ai_settings_v1';

export interface SearchSnippet {
  title: string;
  url: string;
  snippet: string;
}

export function loadAISettings(): AISettings {
  const defaults: AISettings = {
    enabled: false,
    provider: 'openai_compat',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    apiKey: '',
    searchProvider: 'none',
    searchApiKey: '',
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...defaults, ...(JSON.parse(raw) as Partial<AISettings>) };
    }
  } catch {
    // ignore
  }
  return defaults;
}

export function saveAISettings(settings: AISettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export async function runLiveWebSearchDirect(
  queries: string[],
  settings: AISettings
): Promise<SearchSnippet[]> {
  return runLiveWebSearch(queries, settings);
}

export async function callLLMDirect(
  settings: AISettings,
  systemPrompt: string,
  userPrompt: string
): Promise<{ content: string; groundingSources: { title: string; url: string }[] }> {
  return callLLM(settings, systemPrompt, userPrompt);
}

async function runLiveWebSearch(
  queries: string[],
  settings: AISettings
): Promise<SearchSnippet[]> {
  if (settings.searchProvider !== 'bocha' && settings.searchProvider !== 'tavily') {
    return [];
  }

  const results: SearchSnippet[] = [];

  for (const query of queries.slice(0, 2)) {
    // 1. Prefer backend proxy first to avoid browser CORS restrictions
    try {
      const proxyResp = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: settings.searchProvider,
          apiKey: settings.searchApiKey.trim(),
          query,
        }),
      });
      if (proxyResp.ok && proxyResp.headers.get('content-type')?.includes('application/json')) {
        const data = (await proxyResp.json()) as { results?: SearchSnippet[] };
        if (Array.isArray(data.results)) {
          results.push(...data.results);
          continue;
        }
      }
    } catch {
      // fallback to direct browser call when statically hosted
    }

    // 2. Direct call fallback (works if provider supports CORS)
    if (!settings.searchApiKey.trim()) continue;
    try {
      if (settings.searchProvider === 'tavily') {
        const resp = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: settings.searchApiKey.trim(),
            query,
            search_depth: 'basic',
            max_results: 4,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            results?: { title?: string; url?: string; content?: string }[];
          };
          for (const r of data.results || []) {
            results.push({
              title: String(r.title || '搜索结果'),
              url: String(r.url || ''),
              snippet: String(r.content || '').slice(0, 220),
            });
          }
        }
      } else if (settings.searchProvider === 'bocha') {
        const resp = await fetch('https://api.bochaai.com/v1/web-search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${settings.searchApiKey.trim()}`,
          },
          body: JSON.stringify({
            query,
            freshness: 'oneMonth',
            summary: true,
            count: 4,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            data?: { webPages?: { value?: { name?: string; url?: string; snippet?: string; summary?: string }[] } };
          };
          for (const r of data.data?.webPages?.value || []) {
            results.push({
              title: String(r.name || '网页结果'),
              url: String(r.url || ''),
              snippet: String(r.summary || r.snippet || '').slice(0, 220),
            });
          }
        }
      }
    } catch {
      // ignore direct CORS failure cleanly; LLM will still answer
    }
  }

  // Deduplicate by URL
  const seen = new Set<string>();
  return results.filter((item) => {
    const key = item.url || item.title;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function callLLM(
  settings: AISettings,
  systemPrompt: string,
  userPrompt: string
): Promise<{ content: string; groundingSources: { title: string; url: string }[] }> {
  const useGeminiGrounding =
    settings.provider === 'gemini' && settings.searchProvider === 'gemini_grounding';

  // Try server proxy if user hasn't configured client key (server may have env key)
  if (!settings.apiKey.trim()) {
    const resp = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemPrompt,
        userPrompt,
        enableGoogleSearch: useGeminiGrounding,
      }),
    });
    if (!resp.ok || !resp.headers.get('content-type')?.includes('application/json')) {
      throw new Error('未配置 AI Key（点右上角「AI 引擎」填入 DeepSeek / Gemini API Key 即可开启）');
    }
    const data = (await resp.json()) as {
      content: string;
      groundingSources?: { title: string; url: string }[];
    };
    return { content: data.content, groundingSources: data.groundingSources || [] };
  }

  if (settings.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      settings.model || 'gemini-2.5-flash'
    )}:generateContent?key=${encodeURIComponent(settings.apiKey.trim())}`;
    const payload: Record<string, unknown> = {
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.5 },
    };
    if (useGeminiGrounding) {
      payload.tools = [{ google_search: {} }];
    }
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      throw new Error(`Gemini API 请求失败 (${resp.status})`);
    }
    const data = (await resp.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
        groundingMetadata?: {
          groundingChunks?: { web?: { title?: string; uri?: string } }[];
        };
      }[];
    };
    const cand = data.candidates?.[0];
    const groundingSources = (cand?.groundingMetadata?.groundingChunks || [])
      .map((c) => ({
        title: String(c.web?.title || '网页来源'),
        url: String(c.web?.uri || ''),
      }))
      .filter((s) => Boolean(s.url));
    return {
      content: cand?.content?.parts?.[0]?.text || '',
      groundingSources,
    };
  }

  // OpenAI compatible (DeepSeek / Moonshot / Qwen / SiliconFlow / OpenAI etc.)
  const base = settings.baseUrl.replace(/\/+$/, '');
  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.model || 'deepseek-chat',
      temperature: 0.5,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!resp.ok) {
    throw new Error(`AI 接口请求失败 (${resp.status})，请检查 Base URL、模型名与 API Key`);
  }
  const data = (await resp.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return {
    content: data.choices?.[0]?.message?.content || '',
    groundingSources: [],
  };
}

function extractJsonBlock<T>(raw: string): T {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('AI 返回格式未能解析为 JSON');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as T;
}

export async function generateAIRecommendations(
  filters: SearchFilters,
  settings: AISettings
): Promise<ScoredDestination[]> {
  const holiday = HOLIDAY_META[filters.holidayType];
  const vibesText =
    filters.vibes.length > 0
      ? filters.vibes.map((v) => VIBE_LABELS[v].label).join('、')
      : '风格多元（请给 3 个不同风格）';
  const todayStr = new Date().toISOString().slice(0, 10);
  const yearStr = todayStr.slice(0, 4);

  // Optional live web search context for DeepSeek / OpenAI-compatible models
  const searchSnippets = await runLiveWebSearch(
    [
      `${filters.origin}出发 ${filters.days}天 冷门 小众 旅游 避人流 ${yearStr}`,
      `${filters.origin}周边 ${holiday.label} 避雷 劝退 堵车 酒店涨价 真实体验`,
    ],
    settings
  );

  const liveContextBlock =
    searchSnippets.length > 0
      ? `\n\n以下是刚检索到的近 30 天全网真实讨论与避雷情报，请优先据此排除近期刚变网红、修路封山或暴涨价的地点：\n` +
        searchSnippets.map((s, i) => `[${i + 1}] ${s.title}：${s.snippet}`).join('\n')
      : '';

  const systemPrompt = `你是「避人去哪 OffPeak」反网红出行决策引擎（当前日期：${todayStr}）。你极其痛恨小红书滤镜照骗、网红扎堆和高溢价景点。
你必须严格返回合法 JSON（不要多余解释），格式：
{
  "picks": [
    {
      "id": "ai-slug",
      "name": "省/市 + 具体小众冷门目的地名",
      "province": "省市",
      "regionLabel": "地理区位",
      "subtitle": "一句大白话亮点",
      "vibes": ["mountain"],
      "durationHours": 2.2,
      "mode": "hsr",
      "routeNote": "具体交通路线",
      "quietIndex": 90,
      "normalHotelPrice": 200,
      "holidayHotelPrice": 260,
      "budgetPerPersonPerDay": 250,
      "filterRisk": "low",
      "filterNote": "真实滤镜评估",
      "pros": ["亮点1", "亮点2", "亮点3"],
      "cons": ["狠话劝退点1", "狠话劝退点2", "狠话劝退点3"],
      "avoidTraps": ["具体避坑1", "具体避坑2"],
      "localEats": [{"name": "片区老店方向", "dish": "当地菜", "tip": "吃法"}],
      "stayArea": {"area": "建议住宿片区", "reason": "理由", "priceRange": "¥180-320/晚"},
      "rainPlanB": "雨天备选",
      "tags": ["标签1", "标签2", "标签3"],
      "itinerary": [
        {
          "day": 1,
          "title": "标题",
          "summary": "概括",
          "stops": [{"time": "10:00", "place": "地点", "duration": "2h", "note": "说明", "amapQuery": "地名"}]
        }
      ]
    }
  ]
}`;

  const userPrompt = `请为以下条件推荐 3 个风格不同、真正人少、节假日酒店溢价低、无网红滤镜泡沫的中国真实目的地：
- 出发城市：${filters.origin}
- 假期类型：${holiday.label}（${filters.days} 天）
- 交通偏好：${filters.transport === 'hsr' ? '高铁优先' : filters.transport === 'drive' ? '自驾优先' : '不限'}，单程尽量 ≤ ${filters.maxHours} 小时
- 每日预算上限（不含大交通）：¥${filters.maxBudgetPerDay}
- 偏好氛围：${vibesText}
- 避人流严格度：${filters.antiCrowdLevel}
- 补充需求：${filters.customNote || '无'}
注意：每个地点必须写出 3 条极其诚实的劝退缺点（交通、天气、设施或夜生活短板），绝不能写彩虹屁。${liveContextBlock}`;

  const { content, groundingSources } = await callLLM(settings, systemPrompt, userPrompt);
  const parsed = extractJsonBlock<{ picks: any[] }>(content);
  if (!Array.isArray(parsed.picks) || parsed.picks.length === 0) {
    throw new Error('AI 未返回有效推荐列表');
  }

  const combinedSources = [
    ...groundingSources,
    ...searchSnippets.map((s) => ({ title: s.title, url: s.url })).filter((s) => Boolean(s.url)),
  ].slice(0, 4);
  const liveVerified = combinedSources.length > 0;

  const tones: Destination['coverTone'][] = ['moss', 'ochre', 'sea'];
  return parsed.picks.slice(0, 3).map((p, idx): ScoredDestination => {
    const normalPrice = Number(p.normalHotelPrice) || 220;
    const holidayPrice = Number(p.holidayHotelPrice) || 290;
    const effectiveHotelPrice = Math.round(
      normalPrice + Math.max(0, holidayPrice - normalPrice) * holiday.premiumFactor
    );
    const hotelPremiumPct =
      normalPrice > 0 ? Math.round(((effectiveHotelPrice - normalPrice) / normalPrice) * 100) : 20;

    const dest: Destination = {
      id: p.id || `ai-${Date.now().toString(36)}-${idx}`,
      name: String(p.name || '小众冷门目的地'),
      province: String(p.province || ''),
      regionLabel: String(p.regionLabel || (liveVerified ? 'AI 联网实时挖掘' : 'AI 实时挖掘')),
      subtitle: String(p.subtitle || ''),
      vibes: Array.isArray(p.vibes) && p.vibes.length > 0 ? p.vibes : ['mountain'],
      recommendedDays: [filters.days],
      bestSeasons: ['春', '秋'],
      accessByOrigin: {},
      fallbackAccess: {
        mode: p.mode === 'drive' || p.mode === 'hsr_plus_car' ? p.mode : 'hsr',
        durationHours: Number(p.durationHours) || 2.5,
        routeNote: String(p.routeNote || '按需规划交通'),
      },
      metrics: {
        quietBaseScore: Number(p.quietIndex) || 88,
        normalHotelPrice: normalPrice,
        holidayHotelPrice: holidayPrice,
        trendSpike30d: 8,
        filterRisk: p.filterRisk === 'high' || p.filterRisk === 'medium' ? p.filterRisk : 'low',
        filterNote: String(p.filterNote || 'AI 交叉评估：偏真实体验'),
        budgetPerPersonPerDay: Number(p.budgetPerPersonPerDay) || 260,
      },
      pros: Array.isArray(p.pros) ? p.pros.slice(0, 3) : ['人少清静'],
      cons: Array.isArray(p.cons) ? p.cons.slice(0, 3) : ['需提前核实当地天气与接驳'],
      avoidTraps: Array.isArray(p.avoidTraps) ? p.avoidTraps : [],
      localEats: Array.isArray(p.localEats) ? p.localEats : [],
      stayArea: p.stayArea || { area: '老城或交通便捷片区', reason: '性价比高', priceRange: '¥200–350/晚' },
      rainPlanB: String(p.rainPlanB || '改逛本地博物馆与老茶馆'),
      itinerary: Array.isArray(p.itinerary) ? p.itinerary : [],
      tags: Array.isArray(p.tags) ? p.tags.slice(0, 4) : ['AI挖掘', '反网红'],
      coverTone: tones[idx % tones.length],
    };

    return {
      destination: dest,
      access: dest.fallbackAccess,
      finalScore: Math.min(98, Math.max(75, Number(p.quietIndex) || 89)),
      quietIndex: Math.min(98, Math.max(60, Number(p.quietIndex) || 89)),
      hotelPremiumPct,
      effectiveHotelPrice,
      matchBadges: [
        liveVerified ? '已联网校验' : 'AI 挖掘',
        `溢价 +${hotelPremiumPct}%`,
        '含真实劝退',
      ],
      whyPicked: `AI 针对「${filters.origin} · ${filters.days}天」挖掘的反网红方案`,
      source: 'ai',
      liveVerified,
      liveSources: combinedSources,
    };
  });
}

export async function runAIAdCritique(
  noteText: string,
  baseResult: AdAnalysisResult,
  settings: AISettings
): Promise<{ critique: string; liveEvidenceCount: number }> {
  const reverseQuery = baseResult.reverseSearchQueries[0];
  const snippets = reverseQuery ? await runLiveWebSearch([reverseQuery], settings) : [];

  const liveBlock =
    snippets.length > 0
      ? `\n\n联网检索到的全网真实避雷/吐槽参考：\n` +
        snippets.map((s, i) => `[${i + 1}] ${s.title}：${s.snippet}`).join('\n')
      : '';

  const systemPrompt =
    '你是一名毒舌但极其客观的资深旅行防坑编辑。请用 130 字以内一针见血地拆穿这段旅游帖子的软广套路、滤镜可能掩盖的真相，以及去之前最该核查的 1 个实操问题。如果提供了联网吐槽情报请直接结合点评。直接输出中文短评，不要客套。';
  const userPrompt = `待鉴定的小红书/攻略文本：\n${noteText}\n\n规则引擎初评软广分：${baseResult.adScore}/100。${liveBlock}`;
  const { content, groundingSources } = await callLLM(settings, systemPrompt, userPrompt);
  return {
    critique: content,
    liveEvidenceCount: snippets.length + groundingSources.length,
  };
}
