import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  MapPin,
  Music,
  ShieldCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { AISettings, EventCategory } from '../types/travel';
import { EVENT_CATEGORY_META, detectSeasonContext } from '../data/localEvents';
import {
  LocalEventsResult,
  buildCityEventDeepLinks,
  buildWechatEventInvite,
  getCuratedLocalEvents,
  searchLiveLocalEvents,
} from '../engine/localEventsEngine';
import { addDays, formatLocalDate, formatShortDateWithWeekday, getDatePresetRange } from '../engine/weatherClient';

const QUICK_CITIES = ['杭州', '上海', '北京', '深圳', '广州', '成都', '南京', '重庆', '武汉', '西安'];

const CATEGORY_KEYS: EventCategory[] = [
  'all',
  'holiday_market',
  'exhibition',
  'music_stage',
  'outdoor_chill',
  'craft_food',
];

interface LocalEventsPanelProps {
  defaultCity: string;
  aiSettings: AISettings;
  onCopyText: (text: string, msg: string) => void;
  onOpenSettings: () => void;
}

export const LocalEventsPanel: React.FC<LocalEventsPanelProps> = ({
  defaultCity,
  aiSettings,
  onCopyText,
  onOpenSettings,
}) => {
  const todayStr = useMemo(() => formatLocalDate(new Date()), []);
  const [city, setCity] = useState<string>(defaultCity || '杭州');
  const [date, setDate] = useState<string>(todayStr);
  const [category, setCategory] = useState<EventCategory>('all');
  const [onlyLowCrowd, setOnlyLowCrowd] = useState<boolean>(false);
  const [customInterest, setCustomInterest] = useState<string>('');

  const [liveResult, setLiveResult] = useState<LocalEventsResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [stageMsg, setStageMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const curatedResult = useMemo(
    () => getCuratedLocalEvents(city, date, category),
    [city, date, category]
  );

  // Use live AI result only when it matches current city & date
  const activeResult =
    liveResult && liveResult.city === city.trim() && liveResult.date === date
      ? {
          ...liveResult,
          events:
            category === 'all'
              ? liveResult.events
              : liveResult.events.filter((e) => e.category === category),
        }
      : curatedResult;

  const displayedEvents = onlyLowCrowd
    ? activeResult.events.filter((e) => e.crowdLevel === 'low')
    : activeResult.events;

  const season = detectSeasonContext(date);
  const deepLinks = buildCityEventDeepLinks(city.trim() || '杭州', date);

  const handleLiveSearch = async () => {
    const targetCity = city.trim();
    if (!targetCity) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await searchLiveLocalEvents({
        city: targetCity,
        date,
        category,
        customInterest,
        settings: aiSettings,
        onProgress: (m) => setStageMsg(m),
      });
      setLiveResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '实时活动检索失败';
      setErrorMsg(msg);
      if (!aiSettings.apiKey.trim()) {
        onOpenSettings();
      }
    } finally {
      setLoading(false);
      setStageMsg('');
    }
  };

  const getNewYearsEveDate = () => `${todayStr.slice(0, 4)}-12-31`;

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Top Search & Season Radar Panel */}
      <section className="panel" style={{ display: 'grid', gap: 15 }}>
        <div>
          <div className="hero-eyebrow" style={{ marginBottom: 8 }}>
            <span>{season.emoji}</span>
            自动识别当前档期：{season.label}（{formatShortDateWithWeekday(date)}）
          </div>
          <h2 style={{ margin: '0 0 6px', fontSize: 21, fontWeight: 850 }}>
            当地活动雷达 · 今天 / 周末去哪玩不踩雷
          </h2>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            不出远门时，快速搜寻所在城市（或目的地城市）的<strong>节日限定市集、免费高质美术馆展、Livehouse 演出与避挤慢走路线</strong>，同样附带错峰时段与真实劝退点。
          </p>
        </div>

        {/* City + Exact Date */}
        <div className="filter-row-two">
          <div>
            <div className="filter-block-label">
              <span>1. 搜哪个城市（支持手填全国任意城市）</span>
            </div>
            <input
              type="text"
              className="text-input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="例如：杭州、上海、北京、苏州、青岛…"
            />
            <div className="chip-row" style={{ marginTop: 8 }}>
              {QUICK_CITIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`chip ${city === c ? 'selected' : ''}`}
                  style={{ padding: '4px 10px', fontSize: 12 }}
                  onClick={() => setCity(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="filter-block-label">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <CalendarDays size={14} color="var(--primary)" />
                2. 选具体哪一天去玩
              </span>
              <span className="filter-block-hint">{formatShortDateWithWeekday(date)}</span>
            </div>
            <input
              type="date"
              className="text-input"
              aria-label="活动日期"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
            <div className="chip-row" style={{ marginTop: 8 }}>
              <button
                type="button"
                className={`chip ${date === todayStr ? 'selected' : ''}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setDate(todayStr)}
              >
                今天（{todayStr.slice(5)}）
              </button>
              <button
                type="button"
                className={`chip ${date === addDays(todayStr, 1) ? 'selected' : ''}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setDate(addDays(todayStr, 1))}
              >
                明天
              </button>
              <button
                type="button"
                className="chip"
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setDate(getDatePresetRange('this_weekend').startDate)}
              >
                本周末
              </button>
              <button
                type="button"
                className={`chip ${date === getNewYearsEveDate() ? 'selected' : ''}`}
                style={{ padding: '4px 10px', fontSize: 12 }}
                onClick={() => setDate(getNewYearsEveDate())}
              >
                跨年 12/31
              </button>
            </div>
          </div>
        </div>

        {/* Category filter + low crowd toggle */}
        <div>
          <div className="filter-block-label">
            <span>3. 想看哪类活动</span>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer', color: 'var(--primary)' }}>
              <input
                type="checkbox"
                checked={onlyLowCrowd}
                onChange={(e) => setOnlyLowCrowd(e.target.checked)}
              />
              只看「人少清静」活动
            </label>
          </div>
          <div className="chip-row">
            {CATEGORY_KEYS.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${category === cat ? 'selected' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {EVENT_CATEGORY_META[cat].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <input
            type="text"
            className="text-input"
            value={customInterest}
            onChange={(e) => setCustomInterest(e.target.value)}
            placeholder={`补充想玩的内容（用于全网实时搜），例如：圣诞亮灯、爵士乐、脱口秀、热红酒、免费看展、亲子…`}
          />
        </div>

        {/* Actions + Real-time Platform Direct Links */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleLiveSearch}
            disabled={loading || !city.trim()}
          >
            <Globe size={15} />
            {loading
              ? stageMsg || `正在实时搜寻 ${city} 最新活动并去广…`
              : `全网实时搜「${city || '当地'} · ${date.slice(5)}」最新活动（去软广）`}
          </button>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            <a href={deepLinks.xhsEventSearch} target="_blank" rel="noreferrer" className="btn btn-soft btn-sm">
              小红书搜避雷活动
              <ExternalLink size={12} />
            </a>
            <a href={deepLinks.damai} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
              <Ticket size={13} />
              大麦今日演出
              <ExternalLink size={12} />
            </a>
            <a href={deepLinks.showstart} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
              <Music size={13} />
              秀动 Livehouse
              <ExternalLink size={12} />
            </a>
            <a href={deepLinks.amapMarket} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
              <MapPin size={13} />
              高德查周边
              <ExternalLink size={12} />
            </a>
          </div>
        </div>

        {errorMsg && (
          <div
            style={{
              background: 'var(--amber-soft)',
              border: '1px solid var(--amber-border)',
              borderRadius: 12,
              padding: '10px 14px',
              fontSize: 13,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span>{errorMsg}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenSettings}>
              去配 DeepSeek / 联网搜索
            </button>
          </div>
        )}
      </section>

      {/* Screening banner when live search ran */}
      {activeResult.mode === 'live_ai' && activeResult.screeningStats.totalScanned > 0 && (
        <div className="info-strip" style={{ marginTop: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 700, color: 'var(--primary)' }}>
            <ShieldCheck size={17} />
            已实时扫描 {activeResult.screeningStats.totalScanned} 条「{activeResult.city}」活动资讯 → 自动踢掉{' '}
            {activeResult.screeningStats.filteredAds} 条疑似软广 → 提炼下方 {displayedEvents.length} 个高质感活动
          </div>
        </div>
      )}

      {/* Results Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 19, fontWeight: 850 }}>
            {activeResult.seasonEmoji} {activeResult.city} · {formatShortDateWithWeekday(activeResult.date)} 精选可玩清单（{displayedEvents.length}）
          </h3>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
            {activeResult.mode === 'live_ai'
              ? '来源：全网实时检索 + 去软广质检精编'
              : '来源：内置城市反网红活动库（点上方按钮可接入 DeepSeek / 联网搜索查当日临时快闪活动）'}
          </div>
        </div>
      </div>

      {/* Event Cards Grid */}
      {displayedEvents.length === 0 ? (
        <section className="panel" style={{ textAlign: 'center', padding: '32px 20px' }}>
          <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)', fontSize: 14 }}>
            当前筛选条件下暂无匹配活动，可以取消「只看人少清静」或切换为「全部活动」，或点上方「全网实时搜」挖掘今日快闪。
          </p>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => {
              setCategory('all');
              setOnlyLowCrowd(false);
            }}
          >
            重置筛选查看全部
          </button>
        </section>
      ) : (
        <section className="events-grid">
          {displayedEvents.map((ev) => {
            const crowdBadge =
              ev.crowdLevel === 'low'
                ? { text: '🟢 人少清静', bg: 'var(--primary-soft)', color: 'var(--primary)' }
                : ev.crowdLevel === 'medium'
                  ? { text: '🟡 错峰很舒服', bg: 'var(--amber-soft)', color: 'var(--amber)' }
                  : { text: '🔴 热门需早到', bg: 'var(--danger-soft)', color: 'var(--danger)' };

            return (
              <article key={ev.id} className="panel" style={{ padding: 17, display: 'flex', flexDirection: 'column', gap: 11 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="tag-pill" style={{ background: crowdBadge.bg, color: crowdBadge.color, fontWeight: 800 }}>
                      {crowdBadge.text}
                    </span>
                    <span className="tag-pill">{EVENT_CATEGORY_META[ev.category]?.short || '活动'}</span>
                    {ev.source === 'live_ai' && (
                      <span className="tag-pill" style={{ background: 'var(--primary)', color: '#fff' }}>
                        <Sparkles size={10} style={{ marginRight: 3 }} />
                        实时搜得
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--primary)' }}>{ev.price}</span>
                </div>

                <div>
                  <h4 style={{ margin: '0 0 5px', fontSize: 17, fontWeight: 850, lineHeight: 1.3 }}>{ev.title}</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={13} color="var(--primary)" />
                      {ev.dateLabel}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <MapPin size={13} color="var(--primary)" />
                      {ev.district} · {ev.venue}
                    </span>
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text)', lineHeight: 1.55 }}>{ev.highlight}</p>

                <div className="truth-box pros" style={{ padding: '9px 11px', fontSize: 12.5 }}>
                  <strong style={{ color: 'var(--primary)' }}>🛡️ 避挤错峰贴士：</strong>
                  {ev.crowdTip}
                </div>

                <div className="truth-box cons" style={{ padding: '9px 11px', fontSize: 12.5 }}>
                  <strong style={{ color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <AlertTriangle size={12} />
                    真实排雷：
                  </strong>
                  {ev.honestWarning}
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  <strong>🎫 怎么去/预约：</strong>
                  {ev.bookingTip}
                </div>

                <div className="tags-row">
                  {ev.tags.map((t) => (
                    <span key={t} className="tag-pill">
                      #{t}
                    </span>
                  ))}
                  {ev.sourceUrl && (
                    <a
                      href={ev.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 700, marginLeft: 'auto' }}
                    >
                      查看来源↗
                    </a>
                  )}
                </div>

                <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border)', display: 'flex', gap: 8 }}>
                  <a
                    href={`https://uri.amap.com/search?keyword=${encodeURIComponent(ev.amapQuery)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                  >
                    <MapPin size={14} />
                    高德地图直达
                    <ExternalLink size={12} />
                  </a>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    style={{ flex: 1 }}
                    onClick={() =>
                      onCopyText(buildWechatEventInvite(ev, date), `已复制「${ev.title}」邀约卡片，去微信群发给朋友！`)
                    }
                  >
                    <Copy size={14} />
                    发微信约朋友
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
