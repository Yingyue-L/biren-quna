import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  BedDouble,
  CalendarDays,
  Car,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  Plane,
  ShieldCheck,
  Sparkles,
  Square,
  Ticket,
  Train,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  AISettings,
  ExecutableGuide,
  HolidayType,
  OriginCity,
  TransportPreference,
  WeekendWeatherForecast,
} from '../types/travel';
import {
  SAMPLE_MIXED_XHS_BATCH,
  formatExecutableGuideMarkdown,
  runXhsCleanedGuidePipeline,
} from '../engine/xhsGuideEngine';
import { ALL_DESTINATIONS } from '../engine/scorer';
import { buildBookingLinks } from '../data/bookingCatalog';
import {
  addDays,
  diffDaysInclusive,
  fetchTripWeather,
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

export interface WorkshopPreset {
  destinationName: string;
  destinationId?: string;
  origin: OriginCity;
  startDate: string;
  endDate: string;
  days: number;
  holidayType: HolidayType;
  transport: TransportPreference;
  weather?: WeekendWeatherForecast | null;
}

interface XhsGuideWorkshopProps {
  preset: WorkshopPreset;
  aiSettings: AISettings;
  onCopyText: (text: string, msg: string) => void;
  onOpenSettings: () => void;
}

export const XhsGuideWorkshop: React.FC<XhsGuideWorkshopProps> = ({
  preset,
  aiSettings,
  onCopyText,
  onOpenSettings,
}) => {
  const [destinationName, setDestinationName] = useState<string>(preset.destinationName);
  const [destinationId, setDestinationId] = useState<string | undefined>(preset.destinationId);
  const [origin, setOrigin] = useState<OriginCity>(preset.origin);
  const [startDate, setStartDate] = useState<string>(preset.startDate);
  const [endDate, setEndDate] = useState<string>(preset.endDate);
  const [extraPreference, setExtraPreference] = useState<string>('');
  const [pastedNotesRaw, setPastedNotesRaw] = useState<string>('');
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [stageText, setStageText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [guide, setGuide] = useState<ExecutableGuide | null>(null);
  const [showScreenedList, setShowScreenedList] = useState<boolean>(true);
  const [checkedBooking, setCheckedBooking] = useState<Record<string, boolean>>({});
  const [checkedPacking, setCheckedPacking] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setDestinationName(preset.destinationName);
    setDestinationId(preset.destinationId);
    setOrigin(preset.origin);
    setStartDate(preset.startDate);
    setEndDate(preset.endDate);
    setErrorMsg('');
  }, [preset.destinationName, preset.destinationId, preset.origin, preset.startDate, preset.endDate]);

  const days = diffDaysInclusive(startDate, endDate);
  const nights = Math.max(0, days - 1);
  const holidayType = inferHolidayTypeFromDays(days);

  const hasAutoSearch =
    aiSettings.searchProvider === 'bocha' ||
    aiSettings.searchProvider === 'tavily' ||
    (aiSettings.provider === 'gemini' && aiSettings.searchProvider === 'gemini_grounding');
  const hasLLM = Boolean(aiSettings.apiKey.trim());

  const handleDateChange = (nextStart: string, nextEnd: string) => {
    const safeEnd = nextEnd < nextStart ? nextStart : nextEnd;
    setStartDate(nextStart);
    setEndDate(safeEnd);
  };

  const handleGenerate = async (overridePasted?: string) => {
    const targetName = destinationName.trim();
    if (!targetName) {
      setErrorMsg('请先选择一个推荐地点，或手动输入任意想去的城市/古镇/海岛');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setCheckedBooking({});
    setCheckedPacking({});

    try {
      // Automatically pull real weather for the exact selected dates
      setStageText(`正在同步 ${startDate}–${endDate} 精准天气预报…`);
      const matchedDest =
        (destinationId && ALL_DESTINATIONS.find((d) => d.id === destinationId)) ||
        ALL_DESTINATIONS.find((d) => d.name === targetName);

      let activeWeather: WeekendWeatherForecast | null = null;
      if (matchedDest) {
        activeWeather = await fetchTripWeather(matchedDest, startDate, endDate).catch(() => null);
      } else {
        // Synthetic Destination shell to resolve geocoding weather for arbitrary custom city
        activeWeather = await fetchTripWeather(
          {
            id: `custom-${targetName}`,
            name: targetName,
            province: targetName,
            regionLabel: '',
            subtitle: '',
            vibes: [],
            recommendedDays: [days],
            bestSeasons: [],
            accessByOrigin: {},
            fallbackAccess: { mode: 'hsr', durationHours: 2.5, routeNote: '' },
            metrics: {
              quietBaseScore: 85,
              normalHotelPrice: 220,
              holidayHotelPrice: 280,
              trendSpike30d: 10,
              filterRisk: 'low',
              filterNote: '',
              budgetPerPersonPerDay: 250,
            },
            pros: [],
            cons: [],
            avoidTraps: [],
            localEats: [],
            stayArea: { area: '', reason: '', priceRange: '' },
            rainPlanB: '',
            itinerary: [],
            tags: [],
            coverTone: 'moss',
          },
          startDate,
          endDate
        ).catch(() => null);
      }

      const result = await runXhsCleanedGuidePipeline(
        {
          destinationName: targetName,
          destinationId,
          origin,
          startDate,
          endDate,
          days,
          holidayType,
          transport: preset.transport,
          weather: activeWeather,
          pastedNotesRaw: overridePasted ?? pastedNotesRaw,
          extraPreference,
        },
        aiSettings,
        (msg) => setStageText(msg)
      );
      setGuide(result);
      setShowScreenedList(result.screenedPosts.length > 0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '生成失败，请检查 AI / 搜索接口配置');
    } finally {
      setLoading(false);
      setStageText('');
    }
  };

  const handleLoadSampleAndRun = async () => {
    setShowPasteBox(true);
    setPastedNotesRaw(SAMPLE_MIXED_XHS_BATCH);
    await handleGenerate(SAMPLE_MIXED_XHS_BATCH);
  };

  const xhsSearchUrl = `https://www.xiaohongshu.com/search_result?keyword=${encodeURIComponent(
    `${destinationName || '冷门旅游'} 避雷 真实 攻略`
  )}`;

  const cleanDestCity = destinationName
    .split(/[·\s]/)[0]
    .replace(/^(广东|浙江|安徽|江苏|河北|山西|四川|重庆|湖北|陕西|福建|湖南|云南|内蒙古)/, '')
    .trim();

  const toggleBookingDone = (key: string) => {
    setCheckedBooking((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderTransitIcon = (mode: string) => {
    if (mode === 'drive') return <Car size={15} color="var(--primary)" />;
    if (mode === 'flight' || mode === 'flight_plus_hsr') return <Plane size={15} color="var(--primary)" />;
    return <Train size={15} color="var(--primary)" />;
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Top Control Panel */}
      <section className="panel" style={{ display: 'grid', gap: 16 }}>
        <div>
          <div className="hero-eyebrow" style={{ marginBottom: 8 }}>
            <Ticket size={14} />
            选具体日期 → 搜小红书去软广 → 直接给出订哪班车/航班、住哪家酒店 + 一键直达下单
          </div>
          <h2 style={{ margin: '0 0 6px', fontSize: 21, fontWeight: 850 }}>
            一站式去广精编 · 零查询直接照着订
          </h2>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            不用再自己开 5 个 App 查车次、比酒店、翻小红书避雷：选好出发和返程日期，直接拿到<strong>具体车次/航班窗口、2 家实名口碑酒店（一键带日期查价）与逐小时高德导航行程</strong>。
          </p>
        </div>

        {/* Automation status strip */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 12,
            background: hasAutoSearch && hasLLM ? 'var(--primary-soft)' : 'var(--amber-soft)',
            border: `1px solid ${hasAutoSearch && hasLLM ? 'var(--primary-border)' : 'var(--amber-border)'}`,
            fontSize: 13,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Globe size={15} color={hasAutoSearch && hasLLM ? 'var(--primary)' : 'var(--amber)'} />
            {hasAutoSearch && hasLLM ? (
              <span>
                <strong>全自动联网搜小红书 + 精编下单模式已就绪</strong>（{aiSettings.model} +{' '}
                {aiSettings.searchProvider === 'bocha'
                  ? '博查搜索'
                  : aiSettings.searchProvider === 'tavily'
                    ? 'Tavily 搜索'
                    : 'Gemini Google 联网'}
                ）
              </span>
            ) : hasLLM ? (
              <span>
                <strong>AI 精编已就绪</strong>：可点右侧挂载博查/Tavily 开启自动搜小红书帖，或直接生成精确车次/酒店执行方案。
              </span>
            ) : (
              <span>
                <strong>免 Key 立即可用</strong>：已内置 24 城实名酒店/高铁站预订目录与该日实时天气；点右侧填入 DeepSeek + 联网搜索即可覆盖全国任意小众城市。
              </span>
            )}
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenSettings}>
            配置 DeepSeek / 联网搜索
          </button>
        </div>

        {/* Destination + Origin */}
        <div className="filter-row-two">
          <div>
            <div className="filter-block-label">
              <span>选定目的地（支持手填全国任意地点）</span>
            </div>
            <input
              type="text"
              className="text-input"
              value={destinationName}
              onChange={(e) => {
                setDestinationName(e.target.value);
                const found = ALL_DESTINATIONS.find((d) => d.name === e.target.value);
                setDestinationId(found?.id);
              }}
              placeholder="例如：安徽绩溪、浙江衢州、福建泉州、四川乐山…"
            />
          </div>

          <div>
            <div className="filter-block-label">出发城市</div>
            <select
              className="text-input"
              value={origin}
              onChange={(e) => setOrigin(e.target.value as OriginCity)}
            >
              {ORIGIN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Exact Travel Dates Selector */}
        <div>
          <div className="filter-block-label">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <CalendarDays size={14} color="var(--primary)" />
              具体出行日期（自动预填到车票/机票/酒店直达链接与当日天气）
            </span>
            <span style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--primary)' }}>
              {days === 1
                ? `${formatShortDateWithWeekday(startDate)} 当天往返（1 天 0 晚）`
                : `${formatShortDateWithWeekday(startDate)} 出发 → ${formatShortDateWithWeekday(endDate)} 返程（${days} 天 ${nights} 晚）`}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div className="date-picker-row" style={{ flex: '1 1 320px' }}>
              <input
                type="date"
                className="text-input"
                aria-label="出发日期"
                value={startDate}
                onChange={(e) => {
                  if (!e.target.value) return;
                  const nextEnd = e.target.value > endDate ? addDays(e.target.value, Math.max(0, days - 1)) : endDate;
                  handleDateChange(e.target.value, nextEnd);
                }}
              />
              <span style={{ color: 'var(--text-muted)', fontWeight: 700, fontSize: 13 }}>至</span>
              <input
                type="date"
                className="text-input"
                aria-label="返程日期"
                min={startDate}
                value={endDate}
                onChange={(e) => {
                  if (!e.target.value) return;
                  handleDateChange(startDate, e.target.value);
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`chip ${days === 1 ? 'selected' : ''}`}
                style={{ padding: '6px 11px', fontSize: 12 }}
                onClick={() => handleDateChange(startDate, startDate)}
              >
                当天往返
              </button>
              <button
                type="button"
                className="chip"
                style={{ padding: '6px 11px', fontSize: 12 }}
                onClick={() => {
                  const r = getDatePresetRange('this_weekend');
                  handleDateChange(r.startDate, r.endDate);
                }}
              >
                本周末
              </button>
              <button
                type="button"
                className="chip"
                style={{ padding: '6px 11px', fontSize: 12 }}
                onClick={() => {
                  const r = getDatePresetRange('next_weekend');
                  handleDateChange(r.startDate, r.endDate);
                }}
              >
                下周末
              </button>
              <button
                type="button"
                className="chip"
                style={{ padding: '6px 11px', fontSize: 12 }}
                onClick={() => {
                  const r = getDatePresetRange('three_day');
                  handleDateChange(r.startDate, r.endDate);
                }}
              >
                3天小长假
              </button>
            </div>
          </div>
        </div>

        {/* Quick pick curated pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 700 }}>快捷切换目的地：</span>
          {ALL_DESTINATIONS.slice(0, 7).map((d) => (
            <button
              key={d.id}
              type="button"
              className={`chip ${destinationName === d.name ? 'selected' : ''}`}
              style={{ padding: '4px 10px', fontSize: 12 }}
              onClick={() => {
                setDestinationName(d.name);
                setDestinationId(d.id);
              }}
            >
              {d.name.split('·')[0].trim()}
            </button>
          ))}
        </div>

        <div>
          <input
            type="text"
            className="text-input"
            value={extraPreference}
            onChange={(e) => setExtraPreference(e.target.value)}
            placeholder="定制偏好（可选）：例如 早上9点后再发车 / 预算酒店300以内 / 想要双床房 / 不吃辣…"
          />
        </div>

        {/* Optional manual batch paste box for XHS notes */}
        <div className="day-card" style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '4px 8px', fontWeight: 700 }}
              onClick={() => setShowPasteBox((v) => !v)}
            >
              <FileText size={14} />
              额外粘贴小红书笔记一起去广合并（可选，多篇用 --- 分隔）
              {showPasteBox ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a
                href={xhsSearchUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
                style={{ fontSize: 12 }}
              >
                去小红书搜避雷帖
                <ExternalLink size={12} />
              </a>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                style={{ fontSize: 12 }}
                onClick={handleLoadSampleAndRun}
                disabled={loading}
              >
                一键试玩（5篇含软广小红书帖）
              </button>
            </div>
          </div>

          {showPasteBox && (
            <textarea
              className="text-area"
              rows={5}
              value={pastedNotesRaw}
              onChange={(e) => setPastedNotesRaw(e.target.value)}
              placeholder="把你在小红书刷到的 3–5 篇帖子全文粘贴进来，每篇之间单独一行输入 --- 隔开，系统会自动逐篇鉴广踢掉广子，只保留真话合成精确下单攻略…"
            />
          )}
        </div>

        {/* Primary Action */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => handleGenerate()}
            disabled={loading || !destinationName.trim()}
          >
            <Sparkles size={16} />
            {loading
              ? stageText || '正在自动搜帖去广并生成精确订票订房手册…'
              : `生成「${destinationName.split('·')[0].trim()}」${startDate.slice(5)} 一站式订票订房攻略`}
          </button>

          {guide && (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() =>
                onCopyText(formatExecutableGuideMarkdown(guide), '完整精确订票订房与行程攻略已复制！')
              }
            >
              <Copy size={14} />
              复制整份执行手册
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="truth-box cons" style={{ fontSize: 13 }}>
            ⚠️ {errorMsg}
          </div>
        )}
      </section>

      {/* Output Section */}
      {guide && (() => {
        const links = buildBookingLinks({
          origin: guide.origin,
          destinationCity: cleanDestCity || guide.destinationName,
          startDate: guide.startDate,
          endDate: guide.endDate,
        });

        return (
          <>
            {/* 1. HERO ONE-CLICK BOOKING CHECKLIST (Zero extra searches needed!) */}
            <section className="panel booking-panel" style={{ display: 'grid', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: 'var(--primary)', marginBottom: 4 }}>
                    <Ticket size={14} />
                    出发前 3 分钟照着订 · 订完一项勾一项（日期已全部自动填好）
                  </div>
                  <h2 style={{ margin: 0, fontSize: 21, fontWeight: 850 }}>
                    {guide.destinationName} · 一键订票订房清单
                  </h2>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 3 }}>
                    {guide.days === 1
                      ? `${formatShortDateWithWeekday(guide.startDate)} 当天往返（0 晚免住宿） · ${guide.totalEstimatedCost}`
                      : `${formatShortDateWithWeekday(guide.startDate)} 出发 → ${formatShortDateWithWeekday(guide.endDate)} 返程（${guide.days}天${guide.nights}晚） · ${guide.totalEstimatedCost}`}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    onCopyText(formatExecutableGuideMarkdown(guide), '已复制整份订票订房+行程手册，发微信群照着下单！')
                  }
                >
                  <Copy size={14} />
                  复制发微信群
                </button>
              </div>

              {guide.weatherSummary && (
                <div className="weather-strip great" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                  🌤️ 所选日期实况天气：{guide.weatherSummary}
                </div>
              )}

              {/* Step 1 & 2: Outbound + Inbound exact transit */}
              <div className="filter-row-two">
                {/* Outbound */}
                <div className={`booking-item ${checkedBooking.outbound ? 'done' : ''}`}>
                  <div className="booking-item-head">
                    <button
                      type="button"
                      className="booking-check-btn"
                      onClick={() => toggleBookingDone('outbound')}
                    >
                      {checkedBooking.outbound ? (
                        <CheckSquare size={17} color="var(--primary)" />
                      ) : (
                        <Square size={17} color="var(--text-muted)" />
                      )}
                      {renderTransitIcon(guide.bookingPlan.outbound.mode)}
                      <span>第 1 步 · 订去程（{formatShortDateWithWeekday(guide.bookingPlan.outbound.date)}）</span>
                    </button>
                    <span className="tag-pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                      {guide.bookingPlan.outbound.duration}
                    </span>
                  </div>

                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {guide.bookingPlan.outbound.fromStation} → {guide.bookingPlan.outbound.toStation}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 700 }}>
                    🕒 黄金出发窗：{guide.bookingPlan.outbound.departWindow}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text)' }}>
                    <strong>推荐班次：</strong>
                    {guide.bookingPlan.outbound.recommendedCode}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    💰 {guide.bookingPlan.outbound.priceEstimate} · {guide.bookingPlan.outbound.bookingTip}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                    {guide.bookingPlan.outbound.mode === 'drive' ? (
                      <a href={links.amapRoute} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                        <MapPin size={13} />
                        高德自驾导航
                        <ExternalLink size={12} />
                      </a>
                    ) : guide.bookingPlan.outbound.mode === 'flight' ||
                      guide.bookingPlan.outbound.mode === 'flight_plus_hsr' ? (
                      <>
                        <a href={links.ctripFlight} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                          <Plane size={13} />
                          查 {guide.startDate.slice(5)} 早班机
                          <ExternalLink size={12} />
                        </a>
                        <a href={links.ctripTrain} target="_blank" rel="noreferrer" className="btn btn-soft btn-sm">
                          查接驳高铁
                          <ExternalLink size={12} />
                        </a>
                      </>
                    ) : (
                      <>
                        <a href={links.ctripTrain} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                          <Train size={13} />
                          一键查 {guide.startDate.slice(5)} 余票
                          <ExternalLink size={12} />
                        </a>
                        <a href={links.train12306} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                          去 12306 订票
                          <ExternalLink size={12} />
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {/* Inbound */}
                <div className={`booking-item ${checkedBooking.inbound ? 'done' : ''}`}>
                  <div className="booking-item-head">
                    <button
                      type="button"
                      className="booking-check-btn"
                      onClick={() => toggleBookingDone('inbound')}
                    >
                      {checkedBooking.inbound ? (
                        <CheckSquare size={17} color="var(--primary)" />
                      ) : (
                        <Square size={17} color="var(--text-muted)" />
                      )}
                      {renderTransitIcon(guide.bookingPlan.inbound.mode)}
                      <span>第 2 步 · 订返程（{formatShortDateWithWeekday(guide.bookingPlan.inbound.date)}）</span>
                    </button>
                    <span className="tag-pill">{guide.bookingPlan.inbound.duration}</span>
                  </div>

                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {guide.bookingPlan.inbound.fromStation} → {guide.bookingPlan.inbound.toStation}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 700 }}>
                    🕒 黄金返程窗：{guide.bookingPlan.inbound.departWindow}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text)' }}>
                    <strong>推荐班次：</strong>
                    {guide.bookingPlan.inbound.recommendedCode}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    💰 {guide.bookingPlan.inbound.priceEstimate} · {guide.bookingPlan.inbound.bookingTip}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                    {guide.bookingPlan.inbound.mode === 'drive' ? (
                      <a
                        href={`https://uri.amap.com/search?keyword=${encodeURIComponent(guide.origin)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        <MapPin size={13} />
                        高德返程路况
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <>
                        <a href={links.ctripReturnTrain} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                          <Train size={13} />
                          一键查 {guide.endDate.slice(5)} 返程票
                          <ExternalLink size={12} />
                        </a>
                        <a href={links.train12306} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                          去 12306
                          <ExternalLink size={12} />
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Step 3: Exact 2 Hotel Picks OR Same-day Zero-Hotel Badge */}
              {guide.nights === 0 || guide.bookingPlan.hotels.length === 0 ? (
                <div className="booking-item" style={{ background: 'var(--primary-soft)', borderColor: 'var(--primary-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ fontWeight: 850, fontSize: 14.5, color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <BedDouble size={16} />
                      第 3 步 · 当天往返无需订酒店（省下 ¥200–¥400 房费！）
                    </div>
                    <a
                      href={links.ctripHotel}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      临时想住一晚？看周边房源
                      <ExternalLink size={12} />
                    </a>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    轻装背一个小包早去晚回即可，完全不用拖行李箱和操心退房时间。
                  </div>
                </div>
              ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ fontWeight: 850, fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--primary)' }}>
                    <BedDouble size={16} />
                    第 3 步 · 直接 2 选 1 订酒店（{guide.startDate.slice(5)} 入住 → {guide.endDate.slice(5)} 退房 · 共 {guide.nights} 晚）
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    已剔除小红书高溢价置换网红民宿，直接比价下单
                  </span>
                </div>

                <div className="filter-row-two">
                  {guide.bookingPlan.hotels.map((hotel, hIdx) => {
                    const hKey = `hotel-${hIdx}`;
                    const hotelLinks = buildBookingLinks({
                      origin: guide.origin,
                      destinationCity: cleanDestCity || guide.destinationName,
                      startDate: guide.startDate,
                      endDate: guide.endDate,
                      hotelQuery: hotel.amapQuery || hotel.name,
                    });
                    return (
                      <div key={hKey} className={`booking-item ${checkedBooking[hKey] ? 'done' : ''}`}>
                        <div className="booking-item-head">
                          <button
                            type="button"
                            className="booking-check-btn"
                            onClick={() => toggleBookingDone(hKey)}
                          >
                            {checkedBooking[hKey] ? (
                              <CheckSquare size={17} color="var(--primary)" />
                            ) : (
                              <Square size={17} color="var(--text-muted)" />
                            )}
                            <span
                              className="tag-pill"
                              style={{
                                background: hotel.tier === 'steady' ? 'var(--primary-soft)' : 'var(--amber-soft)',
                                color: hotel.tier === 'steady' ? 'var(--primary)' : 'var(--amber)',
                              }}
                            >
                              {hotel.tierLabel}
                            </span>
                          </button>
                          <strong style={{ color: 'var(--primary)', fontSize: 13.5 }}>{hotel.pricePerNight}</strong>
                        </div>

                        <div style={{ fontWeight: 850, fontSize: 15, lineHeight: 1.35 }}>{hotel.name}</div>
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          📍 {hotel.area} · 推荐房型：<strong>{hotel.roomType}</strong>
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--text)' }}>✅ {hotel.whyPick}</div>
                        <div style={{ fontSize: 12, color: 'var(--danger)' }}>🚫 {hotel.avoidNote}</div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                          <a href={hotelLinks.ctripHotel} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                            携程直达查 {guide.startDate.slice(5)} 房价
                            <ExternalLink size={12} />
                          </a>
                          <a href={hotelLinks.amapHotel} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                            <MapPin size={12} />
                            高德看位置与差评
                            <ExternalLink size={12} />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Step 4: Local car rental / ticket reservation */}
              <div className={`booking-item ${checkedBooking.local ? 'done' : ''}`}>
                <div className="booking-item-head">
                  <button
                    type="button"
                    className="booking-check-btn"
                    onClick={() => toggleBookingDone('local')}
                  >
                    {checkedBooking.local ? (
                      <CheckSquare size={17} color="var(--primary)" />
                    ) : (
                      <Square size={17} color="var(--text-muted)" />
                    )}
                    <Car size={15} color="var(--primary)" />
                    <span>第 4 步 · 落地租车 / 预约动作（别等到了才发现没车）</span>
                  </button>
                </div>
                <div style={{ fontSize: 13.5, color: 'var(--text)' }}>{guide.bookingPlan.localBookingAction}</div>
              </div>

              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                注：车次时刻、票价与酒店房态随日期实时浮动，上方按钮已自动预填你的出行日期与精确搜索词，点击直达锁票即可。
              </div>
            </section>

            {/* 2. Transparent Soft-Ad Screening Audit Trail */}
            {guide.screenedPosts.length > 0 && (
              <section className="panel" style={{ display: 'grid', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 850, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ShieldCheck size={18} color="var(--primary)" />
                      透明去软广拦截报告（扫 {guide.screeningStats.totalScanned} 篇 · 踢 {guide.screeningStats.filteredAds} 篇软广 · 采信 {guide.screeningStats.keptClean} 篇实话）
                    </h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowScreenedList((v) => !v)}
                  >
                    {showScreenedList ? '收起逐篇审片记录' : '展开逐篇审片记录'}
                    {showScreenedList ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                </div>

                {showScreenedList && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {guide.screenedPosts.map((post) => (
                      <div
                        key={post.id}
                        style={{
                          borderRadius: 12,
                          padding: '10px 12px',
                          border: `1px solid ${post.kept ? 'var(--primary-border)' : 'var(--danger-border)'}`,
                          background: post.kept ? '#f7fbf9' : '#fdf6f4',
                          display: 'grid',
                          gap: 5,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13 }}>
                            {post.kept ? (
                              <CheckCircle2 size={15} color="var(--primary)" />
                            ) : (
                              <XCircle size={15} color="var(--danger)" />
                            )}
                            <span style={{ color: post.kept ? 'var(--primary)' : 'var(--danger)' }}>
                              {post.kept ? '✅ 采信实话' : '🚫 剔除软广'}
                            </span>
                            <span style={{ color: 'var(--text)' }}>{post.title}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className="tag-pill">{post.sourceLabel}</span>
                            <span
                              className="tag-pill"
                              style={{
                                background: post.kept ? 'var(--primary-soft)' : 'var(--danger-soft)',
                                color: post.kept ? 'var(--primary)' : 'var(--danger)',
                              }}
                            >
                              软广分 {post.adScore}
                            </span>
                            {post.url && (
                              <a
                                href={post.url}
                                target="_blank"
                                rel="noreferrer"
                                style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 700 }}
                              >
                                原文↗
                              </a>
                            )}
                          </div>
                        </div>

                        {post.rejectReason && (
                          <div style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 600 }}>
                            拦截原因：{post.rejectReason}
                          </div>
                        )}
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          {post.content.length > 150 ? `${post.content.slice(0, 150)}…` : post.content}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* 3. Hourly Execution Timeline + Cost + Blacklist + Checklist */}
            <section className="panel" style={{ display: 'grid', gap: 18 }}>
              <div className="day-card">
                <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Wallet size={15} />
                  花费明细估算：{guide.totalEstimatedCost}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
                  {guide.costBreakdown.map((c, idx) => (
                    <div key={idx} style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 13 }}>
                        <span>{c.item}</span>
                        <span style={{ color: 'var(--primary)' }}>{c.amount}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{c.note}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gap: 12 }}>
                <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 850 }}>
                  按具体日期排好的逐小时执行时间轴
                </h3>
                {guide.daysPlan.map((day) => (
                  <div key={day.day} className="day-card">
                    <div style={{ fontWeight: 850, fontSize: 15.5, color: 'var(--primary)', marginBottom: 6 }}>
                      Day {day.day}（{day.dateLabel}） · {day.theme}
                    </div>
                    <div>
                      {day.blocks.map((b, i) => (
                        <div key={i} className="stop-row">
                          <div className="stop-time">{b.time}</div>
                          <div style={{ display: 'grid', gap: 4 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: 14.5 }}>{b.action}</strong>
                              <span className="tag-pill">{b.duration}</span>
                              <span className="tag-pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                                {b.cost}
                              </span>
                              <a
                                href={`https://uri.amap.com/search?keyword=${encodeURIComponent(b.amapQuery || b.spot)}`}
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
                                高德导航
                                <ExternalLink size={11} />
                              </a>
                            </div>
                            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>💡 {b.exactTip}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="filter-row-two">
                <div className="truth-box cons">
                  <div className="truth-title">
                    <AlertOctagon size={15} />
                    避雷黑名单（绝对别踩的坑）
                  </div>
                  <ul className="truth-list">
                    {guide.doNotList.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="day-card" style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: 'var(--primary)' }}>
                    🎒 可勾选行前清单（出发前一项项点掉）
                  </div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {guide.packingList.map((item, i) => {
                      const checked = Boolean(checkedPacking[i]);
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setCheckedPacking((prev) => ({ ...prev, [i]: !prev[i] }))}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            padding: '3px 0',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 8,
                            textAlign: 'left',
                            fontSize: 13,
                            textDecoration: checked ? 'line-through' : 'none',
                            color: checked ? 'var(--text-muted)' : 'var(--text)',
                          }}
                        >
                          {checked ? (
                            <CheckSquare size={15} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : (
                            <Square size={15} color="var(--text-muted)" style={{ flexShrink: 0, marginTop: 2 }} />
                          )}
                          <span>{item}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    style={{
                      borderTop: '1px dashed var(--border)',
                      paddingTop: 8,
                      fontSize: 13,
                      color: '#1f4b78',
                      display: 'flex',
                      gap: 6,
                      alignItems: 'flex-start',
                    }}
                  >
                    <CloudRain size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>
                      <strong>雨天无缝 Plan B：</strong>
                      {guide.rainFallback}
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </>
        );
      })()}
    </div>
  );
};
