import React from 'react';
import { CalendarDays, RefreshCw, Search, Sparkles } from 'lucide-react';
import {
  AntiCrowdLevel,
  OriginCity,
  SearchFilters,
  TransportPreference,
  VibeTag,
} from '../types/travel';
import { VIBE_LABELS } from '../engine/scorer';
import {
  addDays,
  diffDaysInclusive,
  formatShortDateWithWeekday,
  getDatePresetRange,
  inferHolidayTypeFromDays,
} from '../engine/weatherClient';

const ORIGIN_CITIES: OriginCity[] = [
  '北京',
  '上海',
  '深圳',
  '广州',
  '杭州',
  '南京',
  '成都',
  '重庆',
  '武汉',
  '西安',
];

const VIBE_KEYS: VibeTag[] = [
  'mountain',
  'ancient_town',
  'food_chill',
  'sea_island',
  'hiking',
  'water_lake',
  'culture_craft',
];

interface FilterPanelProps {
  filters: SearchFilters;
  onChange: (next: SearchFilters) => void;
  onRunCurated: () => void;
  onRunAI: () => void;
  aiLoading: boolean;
  onShuffle: () => void;
}

export const FilterPanel: React.FC<FilterPanelProps> = ({
  filters,
  onChange,
  onRunCurated,
  onRunAI,
  aiLoading,
  onShuffle,
}) => {
  const toggleVibe = (v: VibeTag) => {
    const exists = filters.vibes.includes(v);
    const nextVibes = exists ? filters.vibes.filter((x) => x !== v) : [...filters.vibes, v];
    onChange({ ...filters, vibes: nextVibes });
  };

  const applyDateRange = (startDate: string, endDate: string) => {
    const safeEnd = endDate < startDate ? startDate : endDate;
    const days = diffDaysInclusive(startDate, safeEnd);
    const holidayType = inferHolidayTypeFromDays(days);
    const nextMaxHours =
      days === 1
        ? Math.min(filters.maxHours, 2)
        : holidayType === 'long_holiday'
          ? Math.max(filters.maxHours, 5)
          : Math.max(filters.maxHours, 2.5);
    onChange({
      ...filters,
      startDate,
      endDate: safeEnd,
      days,
      holidayType,
      maxHours: nextMaxHours,
    });
  };

  const applyPreset = (preset: 'same_day' | 'this_weekend' | 'next_weekend' | 'three_day') => {
    const range = getDatePresetRange(preset);
    applyDateRange(range.startDate, range.endDate);
  };

  const nights = Math.max(0, filters.days - 1);

  return (
    <section className="panel">
      <div className="filter-grid">
        {/* 1. 出发城市 */}
        <div>
          <div className="filter-block-label">
            <span>1. 从哪儿出发</span>
            <span className="filter-block-hint">优先按门到门高铁 / 自驾圈精准筛选</span>
          </div>
          <div className="chip-row">
            {ORIGIN_CITIES.map((city) => (
              <button
                key={city}
                type="button"
                className={`chip ${filters.origin === city ? 'selected' : ''}`}
                onClick={() => onChange({ ...filters, origin: city })}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        {/* 2. 具体出行日期 + 交通方式 */}
        <div className="filter-row-two">
          <div>
            <div className="filter-block-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CalendarDays size={14} color="var(--primary)" />
                2. 具体出行日期（自动同步该日天气与订票）
              </span>
              <span className="filter-block-hint" style={{ color: 'var(--primary)', fontWeight: 700 }}>
                {filters.days === 1 ? '当天往返（0晚）' : `${filters.days} 天 ${nights} 晚`}
              </span>
            </div>
            <div className="date-picker-row">
              <input
                type="date"
                className="text-input"
                aria-label="出发日期"
                value={filters.startDate}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  if (!nextStart) return;
                  const keepSpan = Math.max(0, filters.days - 1);
                  const nextEnd = nextStart > filters.endDate ? addDays(nextStart, keepSpan) : filters.endDate;
                  applyDateRange(nextStart, nextEnd);
                }}
              />
              <span style={{ color: 'var(--text-muted)', fontWeight: 700, fontSize: 13 }}>至</span>
              <input
                type="date"
                className="text-input"
                aria-label="返程日期"
                min={filters.startDate}
                value={filters.endDate}
                onChange={(e) => {
                  if (!e.target.value) return;
                  applyDateRange(filters.startDate, e.target.value);
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className={`chip ${filters.days === 1 ? 'selected' : ''}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => applyPreset('same_day')}
              >
                当天往返
              </button>
              <button
                type="button"
                className="chip"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => applyPreset('this_weekend')}
              >
                本周末
              </button>
              <button
                type="button"
                className="chip"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => applyPreset('next_weekend')}
              >
                下周末
              </button>
              <button
                type="button"
                className="chip"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => applyPreset('three_day')}
              >
                3天小长假
              </button>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {filters.days === 1
                  ? `${formatShortDateWithWeekday(filters.startDate)} 早去晚回`
                  : `${formatShortDateWithWeekday(filters.startDate)} → ${formatShortDateWithWeekday(filters.endDate)}`}
              </span>
            </div>
          </div>

          <div>
            <div className="filter-block-label">
              <span>3. 怎么去</span>
              <span className="filter-block-hint">高铁直达或朋友拼车自驾</span>
            </div>
            <div className="segmented">
              {(
                [
                  { id: 'any', label: '不限方式' },
                  { id: 'hsr', label: '高铁优先' },
                  { id: 'drive', label: '自驾优先' },
                ] as { id: TransportPreference; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`segmented-btn ${filters.transport === t.id ? 'active' : ''}`}
                  onClick={() => onChange({ ...filters, transport: t.id })}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. 时长上限 + 避人流严格度 */}
        <div className="filter-row-two">
          <div>
            <div className="filter-block-label">
              <span>单程交通上限</span>
              <span className="filter-block-hint">拒绝把一半周末耗在路上</span>
            </div>
            <div className="range-wrap">
              <input
                type="range"
                min={1.5}
                max={6}
                step={0.5}
                value={filters.maxHours}
                onChange={(e) => onChange({ ...filters, maxHours: Number(e.target.value) })}
              />
              <span className="range-val">≤ {filters.maxHours}h</span>
            </div>
          </div>

          <div>
            <div className="filter-block-label">
              <span>反网红 / 避人流严格度</span>
              <span className="filter-block-hint">越严格越重罚涨价和滤镜地</span>
            </div>
            <div className="segmented">
              {(
                [
                  { id: 'moderate', label: '避开大热门' },
                  { id: 'strict', label: '严格避人' },
                  { id: 'extreme', label: '极致隐世' },
                ] as { id: AntiCrowdLevel; label: string }[]
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  className={`segmented-btn ${filters.antiCrowdLevel === lvl.id ? 'active' : ''}`}
                  onClick={() => onChange({ ...filters, antiCrowdLevel: lvl.id })}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 4. 氛围标签 */}
        <div>
          <div className="filter-block-label">
            <span>4. 这次想怎么玩（可多选，不选则给 3 种不同风格）</span>
            {filters.vibes.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ padding: '2px 8px', fontSize: 12 }}
                onClick={() => onChange({ ...filters, vibes: [] })}
              >
                清空偏好
              </button>
            )}
          </div>
          <div className="chip-row">
            {VIBE_KEYS.map((v) => (
              <button
                key={v}
                type="button"
                className={`chip ${filters.vibes.includes(v) ? 'selected' : ''}`}
                onClick={() => toggleVibe(v)}
              >
                {VIBE_LABELS[v].label}
              </button>
            ))}
          </div>
        </div>

        {/* 补充关键词 */}
        <div>
          <input
            type="text"
            className="text-input"
            placeholder="补充一句话要求（可选），例如：想泡温泉、不想爬太多台阶、想吃海鲜、适合4个朋友微醺聊天…"
            value={filters.customNote}
            onChange={(e) => onChange({ ...filters, customNote: e.target.value })}
          />
        </div>

        <div className="filter-actions">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={onRunCurated}>
              <Search size={16} />
              生成 3 个反网红方案
            </button>
            <button type="button" className="btn btn-secondary" onClick={onShuffle}>
              <RefreshCw size={15} />
              换一组备选
            </button>
          </div>
          <button
            type="button"
            className="btn btn-soft"
            onClick={onRunAI}
            disabled={aiLoading}
            title="接入 DeepSeek / Gemini / OpenAI 兼容 API 实时挖掘冷门地"
          >
            <Sparkles size={15} />
            {aiLoading ? 'AI 正在避坑筛选中…' : 'AI 实时深挖冷门地'}
          </button>
        </div>
      </div>
    </section>
  );
};
