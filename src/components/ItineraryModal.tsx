import React from 'react';
import {
  AlertOctagon,
  BedDouble,
  CloudRain,
  Copy,
  ExternalLink,
  Filter,
  MapPin,
  Utensils,
  X,
} from 'lucide-react';
import { ScoredDestination } from '../types/travel';

interface ItineraryModalProps {
  item: ScoredDestination | null;
  onClose: () => void;
  onCopyText: (text: string, msg: string) => void;
  onOpenWorkshop: (item: ScoredDestination) => void;
}

export const ItineraryModal: React.FC<ItineraryModalProps> = ({
  item,
  onClose,
  onCopyText,
  onOpenWorkshop,
}) => {
  if (!item) return null;
  const d = item.destination;

  const buildPlainItinerary = () => {
    const lines: string[] = [
      `🌿 ${d.name}（${d.province} · 清静分 ${item.quietIndex}/100）`,
      `🚆 交通：${item.access.durationHours}h · ${item.access.routeNote}`,
      `🏨 建议住宿：${d.stayArea.area}（${d.stayArea.priceRange}）`,
      `   理由：${d.stayArea.reason}`,
      '',
      '📅 顺路行程单：',
    ];
    d.itinerary.forEach((day) => {
      lines.push(`\nDay ${day.day}｜${day.title}`);
      lines.push(`思路：${day.summary}`);
      day.stops.forEach((s) => {
        lines.push(`- ${s.time} ${s.place}（约${s.duration}）：${s.note}`);
      });
    });
    lines.push('\n🍜 当地人不排队的吃法：');
    d.localEats.forEach((e) => {
      lines.push(`- ${e.name}：${e.dish}（${e.tip}）`);
    });
    lines.push('\n⚠️ 明确避坑：');
    d.avoidTraps.forEach((t) => lines.push(`- ${t}`));
    lines.push(`\n🌧️ 雨天 Plan B：${d.rainPlanB}`);
    return lines.join('\n');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', marginBottom: 2 }}>
              {d.province} · {d.regionLabel} · 清静分 {item.quietIndex}/100
            </div>
            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 850 }}>{d.name}</h2>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              滤镜实情：{d.metrics.filterNote}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onClose();
                onOpenWorkshop(item);
              }}
            >
              <Filter size={14} />
              搜小红书去广精编
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => onCopyText(buildPlainItinerary(), '已复制完整文字版行程单，可直接贴微信群！')}
            >
              <Copy size={14} />
              复制行程
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="关闭">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {/* 行程时间轴 */}
          <div>
            <h3 style={{ margin: '0 0 10px', fontSize: 16, fontWeight: 800 }}>
              按地理顺路排好的行程（不走回头路）
            </h3>
            <div style={{ display: 'grid', gap: 12 }}>
              {d.itinerary.map((day) => (
                <div key={day.day} className="day-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                    <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--primary)' }}>
                      Day {day.day} · {day.title}
                    </div>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', margin: '4px 0 8px' }}>
                    {day.summary}
                  </div>
                  <div>
                    {day.stops.map((stop, idx) => (
                      <div key={idx} className="stop-row">
                        <div className="stop-time">{stop.time}</div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: 14 }}>{stop.place}</strong>
                            <span className="tag-pill">约 {stop.duration}</span>
                            <a
                              href={`https://uri.amap.com/search?keyword=${encodeURIComponent(stop.amapQuery)}`}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                fontSize: 12,
                                color: 'var(--primary)',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                            >
                              <MapPin size={12} />
                              高德直达
                              <ExternalLink size={11} />
                            </a>
                          </div>
                          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                            {stop.note}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 住哪片区 + 雨天 Plan B */}
          <div className="filter-row-two">
            <div className="day-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 14, color: 'var(--primary)', marginBottom: 6 }}>
                <BedDouble size={16} />
                住哪片区不踩坑
              </div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{d.stayArea.area}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>{d.stayArea.reason}</div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--amber)', marginTop: 6 }}>
                参考价位：{d.stayArea.priceRange}
              </div>
            </div>

            <div className="day-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 14, color: '#2b6cb0', marginBottom: 6 }}>
                <CloudRain size={16} />
                遇到下雨 / 起风 Plan B
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--text)', lineHeight: 1.6 }}>{d.rainPlanB}</div>
            </div>
          </div>

          {/* 当地人吃什么 */}
          <div className="day-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 14, color: 'var(--primary)', marginBottom: 8 }}>
              <Utensils size={16} />
              当地人吃什么（避开网红排队店）
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {d.localEats.map((eat, i) => (
                <div key={i} style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 12px' }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {eat.name} · <span style={{ color: 'var(--primary)' }}>{eat.dish}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                    💡 {eat.tip}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 明确避坑 */}
          {d.avoidTraps.length > 0 && (
            <div className="truth-box cons">
              <div className="truth-title">
                <AlertOctagon size={15} />
                实操避坑（别花冤枉钱和排冤枉队）
              </div>
              <ul className="truth-list">
                {d.avoidTraps.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
