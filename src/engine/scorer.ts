import { DESTINATIONS } from '../data/destinations';
import { EXTRA_DESTINATIONS } from '../data/destinationsExtra';
import {
  Destination,
  HolidayType,
  ScoredDestination,
  SearchFilters,
  VibeTag,
} from '../types/travel';

export const ALL_DESTINATIONS: Destination[] = [...DESTINATIONS, ...EXTRA_DESTINATIONS];

export const VIBE_LABELS: Record<VibeTag, { label: string; short: string }> = {
  mountain: { label: '进山吸氧发呆', short: '山野吸氧' },
  ancient_town: { label: '真古镇/老村落', short: '原生态古村' },
  food_chill: { label: '逛吃躺平碳水', short: '逛吃躺平' },
  sea_island: { label: '错峰看海/海岛', short: '野趣看海' },
  hiking: { label: '轻徒步洗肺', short: '轻徒步' },
  water_lake: { label: '湖泊溪谷发呆', short: '湖溪发呆' },
  culture_craft: { label: '人文古建/手作', short: '人文手作' },
};

export const HOLIDAY_META: Record<
  HolidayType,
  { label: string; defaultDays: number; premiumFactor: number; crowdPenalty: number; desc: string }
> = {
  normal_weekend: {
    label: '普通周末',
    defaultDays: 2,
    premiumFactor: 0.25,
    crowdPenalty: 0,
    desc: '2 天轻出行，尽量不请假',
  },
  small_holiday: {
    label: '3天小长假',
    defaultDays: 3,
    premiumFactor: 1.0,
    crowdPenalty: 6,
    desc: '端午/清明/中秋/元旦或请1休3',
  },
  long_holiday: {
    label: '长假/黄金周',
    defaultDays: 4,
    premiumFactor: 1.4,
    crowdPenalty: 13,
    desc: '五一/国庆/年假，重拳惩罚网红溢价地',
  },
};

export function scoreDestination(dest: Destination, filters: SearchFilters): ScoredDestination {
  const holidayCfg = HOLIDAY_META[filters.holidayType];
  const originAccess = dest.accessByOrigin[filters.origin];
  const access = originAccess ?? dest.fallbackAccess;
  const isDirectOriginMatch = Boolean(originAccess);

  // 1. Hotel premium proxy for real crowd pressure
  const rawHolidayDelta = Math.max(0, dest.metrics.holidayHotelPrice - dest.metrics.normalHotelPrice);
  const effectiveHotelPrice = Math.round(
    dest.metrics.normalHotelPrice + rawHolidayDelta * holidayCfg.premiumFactor
  );
  const hotelPremiumPct =
    dest.metrics.normalHotelPrice > 0
      ? Math.round(((effectiveHotelPrice - dest.metrics.normalHotelPrice) / dest.metrics.normalHotelPrice) * 100)
      : 0;

  // 2. Adjusted Quiet Index (0-100)
  const spikePenalty =
    filters.holidayType === 'long_holiday'
      ? dest.metrics.trendSpike30d * 0.65
      : filters.holidayType === 'small_holiday'
        ? dest.metrics.trendSpike30d * 0.4
        : dest.metrics.trendSpike30d * 0.2;
  const premiumPenalty = Math.max(0, hotelPremiumPct - 25) * 0.28;
  const filterPenalty =
    dest.metrics.filterRisk === 'high' ? 12 : dest.metrics.filterRisk === 'medium' ? 4 : 0;

  const quietIndex = Math.max(
    40,
    Math.min(
      99,
      Math.round(
        dest.metrics.quietBaseScore - holidayCfg.crowdPenalty * 0.45 - spikePenalty - premiumPenalty - filterPenalty
      )
    )
  );

  // 3. Weighted final score
  let score = 50;

  // Origin reachability is critical for weekend / short holidays
  if (isDirectOriginMatch) {
    score += 22;
  } else if (filters.holidayType === 'long_holiday') {
    score += 6; // long holiday allows cross-region travel
  } else {
    score -= 18;
  }

  // Duration fit (same-day round trips strongly prioritize <= 1.8h one-way!)
  if (filters.days === 1) {
    if (access.durationHours <= 1.5) score += 16;
    else if (access.durationHours <= 2.2) score += 7;
    else if (access.durationHours <= 2.6) score -= 8;
    else score -= Math.min(34, (access.durationHours - 2.0) * 14);
  } else if (access.durationHours <= filters.maxHours) {
    score += 10;
    if (access.durationHours <= filters.maxHours * 0.7) {
      score += 3;
    }
  } else {
    const overHours = access.durationHours - filters.maxHours;
    score -= Math.min(26, overHours * 9);
  }

  // Transport mode match
  if (filters.transport === 'hsr') {
    if (access.mode === 'hsr') score += 8;
    else if (access.mode === 'hsr_plus_car') score += 3;
    else score -= 9;
  } else if (filters.transport === 'drive') {
    if (access.mode === 'drive') score += 8;
    else if (access.mode === 'hsr_plus_car') score += 3;
    else score -= 2;
  }

  // Days match (1-day trips work smoothly with short 2-day destinations within 2h)
  if (filters.days === 1) {
    if (dest.recommendedDays.includes(2) && access.durationHours <= 2.2) score += 6;
    else if (Math.min(...dest.recommendedDays) >= 3) score -= 12;
  } else if (dest.recommendedDays.includes(filters.days)) {
    score += 7;
  } else {
    const minDiff = Math.min(...dest.recommendedDays.map((d) => Math.abs(d - filters.days)));
    score -= minDiff * 5;
  }

  // Vibe match
  if (filters.vibes.length > 0) {
    const matchedVibes = dest.vibes.filter((v) => filters.vibes.includes(v));
    if (matchedVibes.length > 0) {
      score += 8 + matchedVibes.length * 4;
    } else {
      score -= 8;
    }
  }

  // Budget fit
  if (dest.metrics.budgetPerPersonPerDay <= filters.maxBudgetPerDay) {
    score += 4;
  } else {
    score -= Math.min(12, ((dest.metrics.budgetPerPersonPerDay - filters.maxBudgetPerDay) / 100) * 6);
  }

  // Anti-crowd strictness weight
  const crowdWeight =
    filters.antiCrowdLevel === 'extreme' ? 0.55 : filters.antiCrowdLevel === 'strict' ? 0.38 : 0.22;
  score += (quietIndex - 80) * crowdWeight;

  if (filters.antiCrowdLevel === 'extreme') {
    if (dest.metrics.filterRisk !== 'low') score -= 10;
    if (dest.metrics.trendSpike30d >= 15) score -= 8;
  } else if (filters.antiCrowdLevel === 'strict') {
    if (dest.metrics.filterRisk === 'high') score -= 8;
    if (dest.metrics.trendSpike30d >= 20) score -= 5;
  }

  // Custom note keyword boost (lightweight semantic matching)
  const note = filters.customNote.trim().toLowerCase();
  if (note) {
    const haystack = [
      dest.name,
      dest.subtitle,
      dest.regionLabel,
      ...dest.tags,
      ...dest.pros,
      ...dest.localEats.map((e) => e.dish),
    ]
      .join(' ')
      .toLowerCase();
    const tokens = note.split(/[\s,，、/]+/).filter((t) => t.length >= 2);
    for (const token of tokens) {
      if (haystack.includes(token)) {
        score += 7;
      }
    }
  }

  const finalScore = Math.max(35, Math.min(99, Math.round(score)));

  // Build crisp match badges
  const matchBadges: string[] = [];
  if (hotelPremiumPct <= 20) matchBadges.push(`假期几乎不涨价 (+${hotelPremiumPct}%)`);
  else if (hotelPremiumPct <= 35) matchBadges.push(`房价溢价温和 (+${hotelPremiumPct}%)`);
  else matchBadges.push(`节假日溢价 +${hotelPremiumPct}%`);

  if (dest.metrics.filterRisk === 'low') matchBadges.push('低滤镜风险');
  if (isDirectOriginMatch && access.durationHours <= 2.2) {
    matchBadges.push(`${filters.origin} ${access.durationHours}h 快达`);
  }
  if (dest.metrics.trendSpike30d <= 10) matchBadges.push('无近期网红暴涨');

  // Why picked summary
  const reasons: string[] = [];
  if (isDirectOriginMatch) {
    reasons.push(`从${filters.origin}${access.mode === 'hsr' ? '高铁直达' : access.mode === 'drive' ? '自驾' : '高铁+接驳'}约 ${access.durationHours}h`);
  } else {
    reasons.push(`跨城精选（约 ${access.durationHours}h）`);
  }
  reasons.push(`预估清静分 ${quietIndex}/100`);
  if (hotelPremiumPct <= 25) {
    reasons.push(`酒店溢价仅 +${hotelPremiumPct}%（说明真不扎堆）`);
  }

  return {
    destination: dest,
    access,
    finalScore,
    quietIndex,
    hotelPremiumPct,
    effectiveHotelPrice,
    matchBadges: matchBadges.slice(0, 3),
    whyPicked: reasons.join(' · '),
    source: 'curated',
  };
}

/**
 * Picks Top 3 destinations with intentional style diversity
 * so the user gets 3 genuinely distinct choices instead of 3 similar ancient towns.
 */
export function recommendTopThree(
  filters: SearchFilters,
  excludeIds: string[] = []
): { picks: ScoredDestination[]; totalMatched: number } {
  const scoredAll = ALL_DESTINATIONS.map((d) => scoreDestination(d, filters)).sort(
    (a, b) => b.finalScore - a.finalScore
  );

  const pool = scoredAll.filter((item) => !excludeIds.includes(item.destination.id));
  const activePool = pool.length >= 3 ? pool : scoredAll;

  const picked: ScoredDestination[] = [];
  const usedPrimaryVibes = new Set<VibeTag>();
  const usedProvinces = new Set<string>();

  // Pass 1: maximize diversity (different primary vibe & different province) among top candidates
  for (const candidate of activePool.slice(0, 10)) {
    if (picked.length >= 3) break;
    const primaryVibe = candidate.destination.vibes[0];
    const prov = candidate.destination.province;
    if (picked.length === 0) {
      picked.push(candidate);
      usedPrimaryVibes.add(primaryVibe);
      usedProvinces.add(prov);
      continue;
    }
    const diffVibe = !usedPrimaryVibes.has(primaryVibe);
    const diffProv = !usedProvinces.has(prov);
    if (diffVibe && diffProv) {
      picked.push(candidate);
      usedPrimaryVibes.add(primaryVibe);
      usedProvinces.add(prov);
    }
  }

  // Pass 2: relax province diversity if < 3
  for (const candidate of activePool) {
    if (picked.length >= 3) break;
    if (picked.some((p) => p.destination.id === candidate.destination.id)) continue;
    const primaryVibe = candidate.destination.vibes[0];
    if (!usedPrimaryVibes.has(primaryVibe)) {
      picked.push(candidate);
      usedPrimaryVibes.add(primaryVibe);
    }
  }

  // Pass 3: fill remaining by highest score
  for (const candidate of activePool) {
    if (picked.length >= 3) break;
    if (picked.some((p) => p.destination.id === candidate.destination.id)) continue;
    picked.push(candidate);
  }

  return {
    picks: picked,
    totalMatched: scoredAll.filter((s) => s.finalScore >= 60).length,
  };
}
