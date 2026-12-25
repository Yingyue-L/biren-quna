import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Filter,
  Globe,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sun,
  Train,
} from 'lucide-react';
import { DayWeather, ScoredDestination, WeekendWeatherForecast } from '../types/travel';

interface DestinationCardProps {
  item: ScoredDestination;
  index: number;
  onInspectItinerary: (item: ScoredDestination) => void;
  onOpenWorkshop: (item: ScoredDestination) => void;
  voteSummary?: { go: number; maybe: number; pass: number };
  weather?: WeekendWeatherForecast | null;
  weatherLoading?: boolean;
  onRetryWeather?: () => void;
}

function renderWeatherIcon(icon: DayWeather['icon']) {
  const props = { size: 14, style: { flexShrink: 0 } };
  switch (icon) {
    case 'sun':
      return <Sun {...props} color="#c47d17" />;
    case 'rain':
      return <CloudRain {...props} color="#2563eb" />;
    case 'storm':
      return <CloudLightning {...props} color="#b84a32" />;
    case 'snow':
      return <CloudSnow {...props} color="#3b82f6" />;
    case 'fog':
      return <CloudFog {...props} color="#64748b" />;
    default:
      return <Cloud {...props} color="#56625d" />;
  }
}

export const DestinationCard: React.FC<DestinationCardProps> = ({
  item,
  index,
  onInspectItinerary,
  onOpenWorkshop,
  voteSummary,
  weather,
  weatherLoading,
  onRetryWeather,
}) => {
  const d = item.destination;
  const modeLabel =
    item.access.mode === 'hsr'
      ? '高铁直达'
      : item.access.mode === 'drive'
        ? '自驾前往'
        : '高铁+接驳';

  const premiumClass =
    item.hotelPremiumPct <= 25 ? 'good' : item.hotelPremiumPct <= 45 ? 'warn' : 'bad';
  const premiumDesc =
    item.hotelPremiumPct <= 20
      ? `溢价 +${item.hotelPremiumPct}% 极稳`
      : item.hotelPremiumPct <= 35
        ? `溢价 +${item.hotelPremiumPct}% 温和`
        : `溢价 +${item.hotelPremiumPct}% 偏高`;

  const filterLabel =
    d.metrics.filterRisk === 'low'
      ? '低 · 所见即所得'
      : d.metrics.filterRisk === 'medium'
        ? '中 · 需错峰避网红点'
        : '高 · 谨防滤镜落差';
  const filterClass =
    d.metrics.filterRisk === 'low' ? 'good' : d.metrics.filterRisk === 'medium' ? 'warn' : 'bad';

  return (
    <article className="dest-card">
      <div className={`dest-cover tone-${d.coverTone}`}>
        <div className="dest-cover-top">
          <span className="option-pill">
            方案 0{index + 1} ·{' '}
            {item.liveVerified ? 'AI 已联网校验' : item.source === 'ai' ? 'AI 深度挖掘' : '反网红精选'}
          </span>
          <span className="quiet-badge">
            <ShieldCheck size={14} />
            清静分 {item.quietIndex}
          </span>
        </div>
        <h3 className="dest-name">{d.name}</h3>
        <div className="dest-region">
          <MapPin size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
          {d.province} · {d.regionLabel}
        </div>
      </div>

      <div className="dest-body">
        <p className="dest-subtitle">{d.subtitle}</p>

        {/* 3 Objective Metrics */}
        <div className="metrics-strip">
          <div className="metric-box">
            <div className="metric-k">门到门交通</div>
            <div className="metric-v">{item.access.durationHours}h</div>
            <div className="metric-sub good">{modeLabel}</div>
          </div>
          <div className="metric-box">
            <div className="metric-k">假期酒店均价</div>
            <div className="metric-v">¥{item.effectiveHotelPrice}</div>
            <div className={`metric-sub ${premiumClass}`}>{premiumDesc}</div>
          </div>
          <div className="metric-box">
            <div className="metric-k">小红书滤镜风险</div>
            <div className="metric-v">
              {d.metrics.filterRisk === 'low' ? '极低' : d.metrics.filterRisk === 'medium' ? '中等' : '偏高'}
            </div>
            <div className={`metric-sub ${filterClass}`}>
              {filterLabel.split(' · ')[1]}
            </div>
          </div>
        </div>

        {/* Real-time Weekend Weather Forecast + Auto Rain Plan B Alert */}
        {weather ? (
          <div className={`weather-strip ${weather.severity}`}>
            <div className="weather-head">
              <span
                style={{
                  color:
                    weather.severity === 'rain_warning'
                      ? '#1d4ed8'
                      : weather.severity === 'caution'
                        ? 'var(--amber)'
                        : 'var(--primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                {weather.severity === 'rain_warning' ? (
                  <CloudRain size={14} />
                ) : weather.severity === 'caution' ? (
                  <Cloud size={14} />
                ) : (
                  <Sun size={14} />
                )}
                {weather.headline}
              </span>
            </div>

            {weather.days.length > 0 && (
              <div className="weather-days">
                {weather.days.map((day) => (
                  <div key={day.date} className="weather-day-pill">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                      {renderWeatherIcon(day.icon)}
                      {day.weekdayLabel} {day.conditionLabel}
                    </span>
                    <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {day.tempMin}~{day.tempMax}℃ · ☂{day.precipProb}%
                    </span>
                  </div>
                ))}
              </div>
            )}

            {weather.severity === 'rain_warning' && (
              <div className="weather-planb-hint">
                <strong>☔ 自动联动雨天 Plan B：</strong>
                {d.rainPlanB}
              </div>
            )}
          </div>
        ) : weatherLoading ? (
          <div className="weather-strip" style={{ color: 'var(--text-muted)', fontSize: 12 }}>
            正在同步本周末实时天气预报…
          </div>
        ) : onRetryWeather ? (
          <div
            className="weather-strip"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              color: 'var(--text-muted)',
              fontSize: 12,
            }}
          >
            <span>本周末实时天气暂未拉取</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '2px 8px', fontSize: 11.5 }}
              onClick={onRetryWeather}
            >
              <RefreshCw size={11} />
              重试
            </button>
          </div>
        ) : null}

        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          <Train size={14} style={{ flexShrink: 0, marginTop: 3, color: 'var(--primary)' }} />
          <span>{item.access.routeNote}</span>
        </div>

        {/* Honest Pros */}
        <div className="truth-box pros">
          <div className="truth-title">
            <CheckCircle2 size={14} />
            为什么值得去（去水实话）
          </div>
          <ul className="truth-list">
            {d.pros.slice(0, 3).map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>

        {/* Brutally Honest Cons */}
        <div className="truth-box cons">
          <div className="truth-title">
            <AlertTriangle size={14} />
            先把丑话说前头（真实劝退点）
          </div>
          <ul className="truth-list">
            {d.cons.slice(0, 3).map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>

        {item.liveSources && item.liveSources.length > 0 && (
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <Globe size={12} color="var(--primary)" />
            <span>联网校验参考：</span>
            {item.liveSources.slice(0, 2).map((s, i) => (
              <a
                key={i}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--primary)', textDecoration: 'underline' }}
              >
                {s.title.slice(0, 14)}
              </a>
            ))}
          </div>
        )}

        <div className="tags-row">
          {d.tags.map((t) => (
            <span key={t} className="tag-pill">
              #{t}
            </span>
          ))}
          <span className="tag-pill">日均约 ¥{d.metrics.budgetPerPersonPerDay}/人</span>
        </div>

        {voteSummary && (voteSummary.go > 0 || voteSummary.maybe > 0 || voteSummary.pass > 0) && (
          <div
            style={{
              fontSize: 12.5,
              background: 'var(--surface-subtle)',
              borderRadius: 10,
              padding: '7px 10px',
              display: 'flex',
              gap: 12,
              fontWeight: 700,
            }}
          >
            <span style={{ color: 'var(--primary)' }}>🔥 想冲 {voteSummary.go}</span>
            <span style={{ color: 'var(--amber)' }}>🤔 备选 {voteSummary.maybe}</span>
            <span style={{ color: 'var(--danger)' }}>🙅 劝退 {voteSummary.pass}</span>
          </div>
        )}

        <div className="dest-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ flex: 1 }}
            onClick={() => onInspectItinerary(item)}
          >
            看行程与避坑
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ flex: 1.15 }}
            onClick={() => onOpenWorkshop(item)}
            title="选定这个地点，搜小红书帖剔除软广并生成精确可执行攻略"
          >
            <Filter size={14} />
            选它·去广精编
          </button>
        </div>
      </div>
    </article>
  );
};
