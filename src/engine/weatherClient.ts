import { DESTINATION_COORDS, GeoPoint } from '../data/coords';
import { DayWeather, Destination, HolidayType, WeekendWeatherForecast } from '../types/travel';

const CACHE_TTL_MS = 30 * 60 * 1000;
const memoryCache = new Map<string, { ts: number; data: WeekendWeatherForecast }>();

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(dateStr: string, offset: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + offset);
  return formatLocalDate(d);
}

export function diffDaysInclusive(startDate: string, endDate: string): number {
  const s = new Date(`${startDate}T12:00:00`).getTime();
  const e = new Date(`${endDate}T12:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 2;
  return Math.max(1, Math.min(10, Math.round((e - s) / 86400000) + 1));
}

export function inferHolidayTypeFromDays(days: number): HolidayType {
  if (days >= 4) return 'long_holiday';
  if (days === 3) return 'small_holiday';
  return 'normal_weekend';
}

export function formatShortDateWithWeekday(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${dateStr.slice(5).replace('-', '/')} ${WEEKDAY_NAMES[d.getDay()]}`;
}

export function getDatePresetRange(preset: 'same_day' | 'this_weekend' | 'next_weekend' | 'three_day'): {
  startDate: string;
  endDate: string;
  days: number;
} {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = today.getDay(); // 0=Sun..6=Sat

  let satOffset = (6 - dow + 7) % 7;
  if (dow === 0) satOffset = 6; // if Sunday, next Saturday

  const baseSat = new Date(today);
  if (preset === 'same_day') {
    // Pick upcoming Saturday (or today if today is already Sat/Sun)
    const target = new Date(today);
    if (dow !== 6 && dow !== 0) {
      target.setDate(today.getDate() + satOffset);
    }
    const iso = formatLocalDate(target);
    return { startDate: iso, endDate: iso, days: 1 };
  }
  if (preset === 'this_weekend') {
    baseSat.setDate(today.getDate() + satOffset);
    const sun = new Date(baseSat);
    sun.setDate(baseSat.getDate() + 1);
    return { startDate: formatLocalDate(baseSat), endDate: formatLocalDate(sun), days: 2 };
  }
  if (preset === 'next_weekend') {
    baseSat.setDate(today.getDate() + satOffset + 7);
    const sun = new Date(baseSat);
    sun.setDate(baseSat.getDate() + 1);
    return { startDate: formatLocalDate(baseSat), endDate: formatLocalDate(sun), days: 2 };
  }
  // 3-day trip starting upcoming Friday or Saturday -> +2 days
  baseSat.setDate(today.getDate() + satOffset);
  const mon = new Date(baseSat);
  mon.setDate(baseSat.getDate() + 2);
  return { startDate: formatLocalDate(baseSat), endDate: formatLocalDate(mon), days: 3 };
}

export function expandDateRange(startDate: string, endDate: string): string[] {
  const count = diffDaysInclusive(startDate, endDate);
  return Array.from({ length: Math.min(5, count) }, (_, i) => addDays(startDate, i));
}

export function formatRangeLabel(startDate: string, endDate: string): string {
  const s = startDate.slice(5).replace('-', '/');
  const e = endDate.slice(5).replace('-', '/');
  return s === e ? s : `${s}–${e}`;
}

function decodeWmoCode(code: number): { label: string; icon: DayWeather['icon']; rainy: boolean } {
  if (code === 0) return { label: '晴', icon: 'sun', rainy: false };
  if (code === 1 || code === 2) return { label: '多云', icon: 'cloud', rainy: false };
  if (code === 3) return { label: '阴', icon: 'cloud', rainy: false };
  if (code === 45 || code === 48) return { label: '雾', icon: 'fog', rainy: false };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: '毛毛雨', icon: 'rain', rainy: true };
  if ([61, 63, 66, 80].includes(code)) return { label: '小到中雨', icon: 'rain', rainy: true };
  if ([65, 67, 81, 82].includes(code)) return { label: '中到大雨', icon: 'storm', rainy: true };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: '降雪', icon: 'snow', rainy: true };
  if ([95, 96, 99].includes(code)) return { label: '雷阵雨', icon: 'storm', rainy: true };
  return { label: '多云', icon: 'cloud', rainy: false };
}

async function resolveCoords(dest: Destination): Promise<GeoPoint | null> {
  const known = DESTINATION_COORDS[dest.id];
  if (known) return known;

  const cleanedName =
    dest.name
      .split(/[·\s]/)[0]
      .replace(/^(中国|广东|浙江|安徽|江苏|河北|山西|四川|重庆|湖北|陕西|福建|湖南|云南|内蒙古)/, '')
      .trim() || dest.province;
  try {
    const resp = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        cleanedName
      )}&count=1&language=zh&format=json`
    );
    if (!resp.ok) return null;
    const json = (await resp.json()) as { results?: { latitude: number; longitude: number }[] };
    const first = json.results?.[0];
    if (!first) return null;
    return { lat: first.latitude, lon: first.longitude, cityQuery: cleanedName };
  } catch {
    return null;
  }
}

/**
 * Fetches real weather for the user's exact selected dates (Open-Meteo supports up to 16 days ahead).
 */
export async function fetchTripWeather(
  dest: Destination,
  startDate: string,
  endDate: string
): Promise<WeekendWeatherForecast | null> {
  const targetDates = expandDateRange(startDate, endDate);
  const cacheKey = `w2:${dest.id}:${targetDates.join(',')}`;
  const cached = memoryCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const stored = sessionStorage.getItem(cacheKey);
    if (stored) {
      const parsed = JSON.parse(stored) as { ts: number; data: WeekendWeatherForecast };
      if (Date.now() - parsed.ts < CACHE_TTL_MS) {
        memoryCache.set(cacheKey, parsed);
        return parsed.data;
      }
    }
  } catch {
    // ignore storage errors
  }

  const coords = await resolveCoords(dest);
  if (!coords) return null;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum` +
    `&timezone=Asia%2FShanghai&forecast_days=16`;

  const resp = await fetch(url);
  if (!resp.ok) return null;

  const data = (await resp.json()) as {
    daily?: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      precipitation_probability_max: number[];
      precipitation_sum: number[];
    };
  };

  if (!data.daily || !Array.isArray(data.daily.time)) return null;

  const days: DayWeather[] = [];
  for (let i = 0; i < data.daily.time.length; i += 1) {
    const dateStr = data.daily.time[i];
    if (!targetDates.includes(dateStr)) continue;
    const code = Number(data.daily.weather_code[i] ?? 0);
    const decoded = decodeWmoCode(code);
    const dt = new Date(`${dateStr}T12:00:00`);
    days.push({
      date: dateStr,
      weekdayLabel: `${dateStr.slice(5).replace('-', '/')}${WEEKDAY_NAMES[dt.getDay()] || ''}`,
      tempMin: Math.round(Number(data.daily.temperature_2m_min[i] ?? 0)),
      tempMax: Math.round(Number(data.daily.temperature_2m_max[i] ?? 0)),
      precipProb: Math.round(Number(data.daily.precipitation_probability_max[i] ?? 0)),
      precipMm: Number(Number(data.daily.precipitation_sum[i] ?? 0).toFixed(1)),
      weatherCode: code,
      conditionLabel: decoded.label,
      icon: decoded.icon,
    });
  }

  // Selected date is more than 16 days ahead (outside meteorological forecast window)
  if (days.length === 0) {
    return {
      destinationId: dest.id,
      days: [],
      severity: 'caution',
      headline: `所选日期（${formatRangeLabel(startDate, endDate)}）距今超过 16 天，临近出发前 2 周将自动同步精准降雨预报`,
      fetchedAt: new Date().toISOString(),
    };
  }

  const maxProb = Math.max(...days.map((d) => d.precipProb));
  const maxMm = Math.max(...days.map((d) => d.precipMm));
  const hasRainCode = days.some((d) => decodeWmoCode(d.weatherCode).rainy);
  const isSeaDestination = dest.vibes.includes('sea_island');

  let severity: WeekendWeatherForecast['severity'] = 'great';
  let headline = `${formatRangeLabel(startDate, endDate)} 预报干爽，适合直接出发`;
  let seaWarning = false;

  if (maxProb >= 55 || maxMm >= 5 || (hasRainCode && maxProb >= 40)) {
    severity = 'rain_warning';
    if (isSeaDestination) {
      seaWarning = true;
      headline = `${formatRangeLabel(startDate, endDate)} 降雨概率 ${maxProb}% · 看海受阴雨影响大，建议改期或启用 Plan B`;
    } else {
      headline = `${formatRangeLabel(startDate, endDate)} 降雨概率 ${maxProb}% · 建议带伞并留意下方雨天 Plan B`;
    }
  } else if (maxProb >= 30 || hasRainCode) {
    severity = 'caution';
    headline = `${formatRangeLabel(startDate, endDate)} 局部有阵雨可能（${maxProb}%），带轻便雨具即可`;
  }

  const forecast: WeekendWeatherForecast = {
    destinationId: dest.id,
    days,
    severity,
    headline,
    seaWarning,
    fetchedAt: new Date().toISOString(),
  };

  const entry = { ts: Date.now(), data: forecast };
  memoryCache.set(cacheKey, entry);
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify(entry));
  } catch {
    // ignore
  }
  return forecast;
}
