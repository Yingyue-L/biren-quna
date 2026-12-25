import { useCallback, useEffect, useState } from 'react';
import { Check, CloudSun, Share2, ShieldCheck, Sparkles, Users } from 'lucide-react';
import {
  AISettings,
  ScoredDestination,
  SearchFilters,
  TripRoom,
  WeekendWeatherForecast,
} from './types/travel';
import { HOLIDAY_META, recommendTopThree } from './engine/scorer';
import {
  fetchTripWeather,
  formatRangeLabel,
  getDatePresetRange,
} from './engine/weatherClient';
import {
  createOrShareRoom,
  decodeRoomFromHash,
  fetchServerRoom,
} from './engine/shareCodec';
import { generateAIRecommendations, loadAISettings, saveAISettings } from './engine/aiClient';
import { ActiveTab, Header } from './components/Header';
import { FilterPanel } from './components/FilterPanel';
import { DestinationCard } from './components/DestinationCard';
import { ItineraryModal } from './components/ItineraryModal';
import { ShareVoteRoom } from './components/ShareVoteRoom';
import { AdInspector } from './components/AdInspector';
import { SettingsModal } from './components/SettingsModal';
import { WorkshopPreset, XhsGuideWorkshop } from './components/XhsGuideWorkshop';
import { LocalEventsPanel } from './components/LocalEventsPanel';
import { MobileTabBar } from './components/MobileTabBar';
import { InstallTipBar } from './components/InstallTipBar';

const INITIAL_DATES = getDatePresetRange('this_weekend');

const DEFAULT_FILTERS: SearchFilters = {
  origin: '上海',
  startDate: INITIAL_DATES.startDate,
  endDate: INITIAL_DATES.endDate,
  holidayType: 'normal_weekend',
  days: INITIAL_DATES.days,
  transport: 'any',
  maxHours: 3,
  maxBudgetPerDay: 350,
  vibes: [],
  antiCrowdLevel: 'strict',
  customNote: '',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('discover');
  const [filters, setFilters] = useState<SearchFilters>(DEFAULT_FILTERS);
  const [excludeIds, setExcludeIds] = useState<string[]>([]);
  const [picks, setPicks] = useState<ScoredDestination[]>(() => recommendTopThree(DEFAULT_FILTERS).picks);
  const [totalMatched, setTotalMatched] = useState<number>(() => recommendTopThree(DEFAULT_FILTERS).totalMatched);

  const [activeItinerary, setActiveItinerary] = useState<ScoredDestination | null>(null);
  const [room, setRoom] = useState<TripRoom | null>(null);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [creatingRoom, setCreatingRoom] = useState<boolean>(false);
  const [roomTitleInput, setRoomTitleInput] = useState<string>('');
  const [creatorNameInput, setCreatorNameInput] = useState<string>(() => {
    try {
      return localStorage.getItem('biren_quna_nickname') || '';
    } catch {
      return '';
    }
  });
  const [showShareModal, setShowShareModal] = useState<boolean>(false);

  const [aiSettings, setAiSettings] = useState<AISettings>(() => loadAISettings());
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [weatherMap, setWeatherMap] = useState<Record<string, WeekendWeatherForecast | null>>({});
  const [weatherLoadingMap, setWeatherLoadingMap] = useState<Record<string, boolean>>({});
  const [workshopPreset, setWorkshopPreset] = useState<WorkshopPreset>(() => {
    const first = recommendTopThree(DEFAULT_FILTERS).picks[0];
    return {
      destinationName: first?.destination.name || '安徽绩溪 · 避开宏村人海的纯正徽州',
      destinationId: first?.destination.id,
      origin: DEFAULT_FILTERS.origin,
      startDate: DEFAULT_FILTERS.startDate,
      endDate: DEFAULT_FILTERS.endDate,
      days: DEFAULT_FILTERS.days,
      holidayType: DEFAULT_FILTERS.holidayType,
      transport: DEFAULT_FILTERS.transport,
      weather: null,
    };
  });
  const selectedRangeLabel = formatRangeLabel(filters.startDate, filters.endDate);

  const openWorkshopWithItem = useCallback(
    (item: ScoredDestination) => {
      setWorkshopPreset({
        destinationName: item.destination.name,
        destinationId: item.destination.id,
        origin: filters.origin,
        startDate: filters.startDate,
        endDate: filters.endDate,
        days: filters.days,
        holidayType: filters.holidayType,
        transport: filters.transport,
        weather: weatherMap[`${item.destination.id}:${filters.startDate}:${filters.endDate}`] || null,
      });
      setActiveTab('workshop');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [filters.days, filters.endDate, filters.holidayType, filters.origin, filters.startDate, filters.transport, weatherMap]
  );

  const loadWeatherForDestinations = useCallback(
    async (items: ScoredDestination[], startDate: string, endDate: string, force = false) => {
      const targets = items.map((i) => i.destination);
      setWeatherLoadingMap((prev) => {
        const next = { ...prev };
        targets.forEach((d) => {
          const k = `${d.id}:${startDate}:${endDate}`;
          if (force || weatherMap[k] === undefined) next[k] = true;
        });
        return next;
      });

      await Promise.all(
        targets.map(async (dest) => {
          const k = `${dest.id}:${startDate}:${endDate}`;
          if (!force && weatherMap[k]) return;
          try {
            const forecast = await fetchTripWeather(dest, startDate, endDate);
            setWeatherMap((prev) => ({ ...prev, [k]: forecast }));
          } catch {
            setWeatherMap((prev) => ({ ...prev, [k]: null }));
          } finally {
            setWeatherLoadingMap((prev) => ({ ...prev, [k]: false }));
          }
        })
      );
    },
    [weatherMap]
  );

  useEffect(() => {
    loadWeatherForDestinations(picks, filters.startDate, filters.endDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picks, filters.startDate, filters.endDate]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2800);
  }, []);

  const copyText = useCallback(
    async (text: string, msg: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(msg);
      } catch {
        // Fallback for restricted webviews
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(msg);
      }
    },
    [showToast]
  );

  // Hydrate shared room from URL hash (#/room/<id> or #/share/<base64>)
  const hydrateFromHash = useCallback(async () => {
    const hash = window.location.hash;
    if (hash.startsWith('#/room/')) {
      const roomId = hash.slice('#/room/'.length).trim();
      if (!roomId) return;
      const loaded = await fetchServerRoom(roomId);
      if (loaded) {
        setRoom(loaded);
        setShareUrl(window.location.href);
        setActiveTab('room');
      } else {
        showToast('未找到该实时投票房间，请确认服务已启动或链接正确');
      }
      return;
    }

    if (hash.startsWith('#/share/')) {
      const decoded = decodeRoomFromHash(hash);
      if (decoded) {
        setRoom(decoded);
        setShareUrl(window.location.href);
        setActiveTab('room');
      }
    }
  }, [showToast]);

  useEffect(() => {
    hydrateFromHash();
    const onHashChange = () => {
      hydrateFromHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [hydrateFromHash]);

  const runCuratedRecommendation = (nextFilters: SearchFilters, nextExclude: string[] = []) => {
    const res = recommendTopThree(nextFilters, nextExclude);
    setPicks(res.picks);
    setTotalMatched(res.totalMatched);
  };

  const handleFiltersChange = (next: SearchFilters) => {
    setFilters(next);
    setExcludeIds([]);
    runCuratedRecommendation(next, []);
  };

  const handleShuffle = () => {
    const nextExclude = [...excludeIds, ...picks.map((p) => p.destination.id)];
    const res = recommendTopThree(filters, nextExclude);
    // Reset cycle if exhausted
    const exhausted = res.picks.every((p) => nextExclude.includes(p.destination.id));
    setExcludeIds(exhausted ? [] : nextExclude);
    setPicks(res.picks);
    setTotalMatched(res.totalMatched);
    showToast(exhausted ? '已回到首组最高分反网红推荐' : '已为你换一组不同风格的备选方案');
  };

  const handleRunAI = async () => {
    setAiLoading(true);
    try {
      const aiPicks = await generateAIRecommendations(filters, aiSettings);
      setPicks(aiPicks);
      showToast('AI 已实时挖出 3 个反网红冷门方案！');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI 调用失败';
      showToast(msg);
      if (!aiSettings.apiKey) {
        setShowSettings(true);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const openShareDialog = () => {
    const holidayLabel = HOLIDAY_META[filters.holidayType].label;
    setRoomTitleInput(`${filters.origin}出发 · ${holidayLabel}避人去哪 3选1`);
    setShowShareModal(true);
  };

  const handleCreateRoom = async () => {
    setCreatingRoom(true);
    const creator = creatorNameInput.trim() || '发起人';
    try {
      localStorage.setItem('biren_quna_nickname', creator);
    } catch {
      // ignore
    }
    try {
      const { room: created, shareUrl: url } = await createOrShareRoom({
        title: roomTitleInput.trim() || `${filters.origin}出发 · 避人出行投票`,
        creatorName: creator,
        filters,
        candidates: picks,
      });
      setRoom(created);
      setShareUrl(url);
      window.history.replaceState(null, '', url.slice(url.indexOf('#')));
      setShowShareModal(false);
      setActiveTab('room');
      showToast(
        created.syncMode === 'server'
          ? '实时群投票房间已创建！复制链接发给朋友吧'
          : '零后端投票链接已生成！发微信群里就能一起选'
      );
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleRefreshRoom = useCallback(async () => {
    if (!room || room.syncMode !== 'server') return;
    const latest = await fetchServerRoom(room.id);
    if (latest) {
      setRoom(latest);
    }
  }, [room]);

  const handleRoomUpdated = (nextRoom: TripRoom, nextShareUrl: string) => {
    setRoom(nextRoom);
    setShareUrl(nextShareUrl);
    if (nextRoom.syncMode === 'url') {
      const hashIdx = nextShareUrl.indexOf('#');
      if (hashIdx !== -1) {
        window.history.replaceState(null, '', nextShareUrl.slice(hashIdx));
      }
    }
    showToast('已记录你的表态！');
  };

  const getVoteSummaryForCard = (destId: string) => {
    if (!room) return undefined;
    const matched = room.votes.filter((v) => v.destinationId === destId);
    if (matched.length === 0) return undefined;
    return {
      go: matched.filter((v) => v.choice === 'go').length,
      maybe: matched.filter((v) => v.choice === 'maybe').length,
      pass: matched.filter((v) => v.choice === 'pass').length,
    };
  };

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        roomVoteCount={room ? room.votes.length : 0}
        hasActiveRoom={Boolean(room)}
        aiSettings={aiSettings}
        onOpenSettings={() => setShowSettings(true)}
      />

      <main className="container">
        <InstallTipBar />
        {activeTab === 'discover' && (
          <>
            <section className="hero">
              <div className="hero-eyebrow">
                <ShieldCheck size={14} />
                不刷 100 篇种草软广 · 只给 3 个带真实劝退点的冷门去处
              </div>
              <h1 className="hero-title">周末 / 节假日去哪躲人潮？3 分钟和朋友定下来</h1>
              <p className="hero-desc">
                用<strong>假期酒店溢价率</strong>与<strong>近期网红热度增速</strong>反推真实拥挤度，每个推荐先给你看 3 条狠话劝退点，选定后一键发微信群让朋友投票。
              </p>
            </section>

            <FilterPanel
              filters={filters}
              onChange={handleFiltersChange}
              onRunCurated={() => {
                runCuratedRecommendation(filters, []);
                showToast(`已按「${filters.origin} · ${HOLIDAY_META[filters.holidayType].label}」刷新 3 个反网红方案`);
              }}
              onRunAI={handleRunAI}
              aiLoading={aiLoading}
              onShuffle={handleShuffle}
            />

            {/* Sticky CTA strip to turn picks into a WeChat friend voting room */}
            <div className="info-strip">
              <div>
                <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--primary)' }}>
                  这 3 个方案拿不定主意？直接拉朋友投票决定
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  一键生成微信群投票链接 + 精炼对比文案 + 高清 PNG 决策海报，零安装直接打开
                </div>
              </div>
              <button type="button" className="btn btn-accent" onClick={openShareDialog}>
                <Share2 size={16} />
                发起群投票 / 分享给朋友
              </button>
            </div>

            <div className="results-header">
              <div>
                <h2 className="results-title">
                  为你挑出的 3 个风格不同去处（{filters.origin}出发）
                </h2>
                <div className="results-meta" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <span>已从全国反网红库筛出 {totalMatched} 个达标去处，按风格互补优先展示 Top 3</span>
                  <span className="tag-pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <CloudSun size={12} />
                    已同步所选日期（{selectedRangeLabel}）免费实时天气
                  </span>
                </div>
              </div>
              <button type="button" className="btn btn-soft btn-sm" onClick={openShareDialog}>
                <Users size={15} />
                把这 3 个发给朋友选
              </button>
            </div>

            <section className="cards-grid">
              {picks.map((item, idx) => {
                const wk = `${item.destination.id}:${filters.startDate}:${filters.endDate}`;
                return (
                  <DestinationCard
                    key={item.destination.id}
                    item={item}
                    index={idx}
                    onInspectItinerary={setActiveItinerary}
                    onOpenWorkshop={openWorkshopWithItem}
                    voteSummary={getVoteSummaryForCard(item.destination.id)}
                    weather={weatherMap[wk]}
                    weatherLoading={Boolean(weatherLoadingMap[wk])}
                    onRetryWeather={() =>
                      loadWeatherForDestinations([item], filters.startDate, filters.endDate, true)
                    }
                  />
                );
              })}
            </section>
          </>
        )}

        {activeTab === 'events' && (
          <div style={{ paddingTop: 22 }}>
            <LocalEventsPanel
              defaultCity="杭州"
              aiSettings={aiSettings}
              onCopyText={copyText}
              onOpenSettings={() => setShowSettings(true)}
            />
          </div>
        )}

        {activeTab === 'workshop' && (
          <div style={{ paddingTop: 22 }}>
            <XhsGuideWorkshop
              preset={workshopPreset}
              aiSettings={aiSettings}
              onCopyText={copyText}
              onOpenSettings={() => setShowSettings(true)}
            />
          </div>
        )}

        {activeTab === 'room' && (
          <div style={{ paddingTop: 22 }}>
            <ShareVoteRoom
              room={room}
              shareUrl={shareUrl}
              onRoomUpdated={handleRoomUpdated}
              onRefreshRoom={handleRefreshRoom}
              onInspectItinerary={setActiveItinerary}
              onOpenWorkshop={openWorkshopWithItem}
              onCopyText={copyText}
              onBackToDiscover={() => setActiveTab('discover')}
            />
          </div>
        )}

        {activeTab === 'inspector' && (
          <div style={{ paddingTop: 22 }}>
            <AdInspector
              aiSettings={aiSettings}
              onCopyText={copyText}
              onOpenSettings={() => setShowSettings(true)}
            />
          </div>
        )}
      </main>

      {/* Create Share Room Modal */}
      {showShareModal && (
        <div className="modal-backdrop" onClick={() => setShowShareModal(false)} role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)' }}>和朋友一起 3 选 1</div>
                <h2 style={{ margin: 0, fontSize: 19, fontWeight: 850 }}>发起群投票房间</h2>
              </div>
            </div>
            <div className="modal-body" style={{ gap: 14 }}>
              <div>
                <div className="filter-block-label">投票标题（会显示在发群的卡片和海报上）</div>
                <input
                  type="text"
                  className="text-input"
                  value={roomTitleInput}
                  onChange={(e) => setRoomTitleInput(e.target.value)}
                  placeholder="例如：端午不去人挤人 · 我们选哪个？"
                />
              </div>
              <div>
                <div className="filter-block-label">你的昵称</div>
                <input
                  type="text"
                  className="text-input"
                  value={creatorNameInput}
                  onChange={(e) => setCreatorNameInput(e.target.value)}
                  placeholder="例如：老李 / 小周"
                />
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', background: 'var(--bg)', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)' }}>
                将打包当前这 3 个方案：
                <strong style={{ display: 'block', marginTop: 4, color: 'var(--text)' }}>
                  {picks.map((p, i) => `${i + 1}. ${p.destination.name}`).join('  ｜  ')}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowShareModal(false)}>
                  取消
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCreateRoom}
                  disabled={creatingRoom}
                >
                  <Sparkles size={15} />
                  {creatingRoom ? '生成中…' : '创建并去分享'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ItineraryModal
        item={activeItinerary}
        onClose={() => setActiveItinerary(null)}
        onCopyText={copyText}
        onOpenWorkshop={openWorkshopWithItem}
      />

      <SettingsModal
        open={showSettings}
        settings={aiSettings}
        onSave={(next) => {
          setAiSettings(next);
          saveAISettings(next);
          showToast('AI 引擎配置已保存到本机浏览器');
        }}
        onClose={() => setShowSettings(false)}
      />

      {toastMsg && (
        <div className="toast" role="status">
          <Check size={15} style={{ color: '#84d9b0' }} />
          <span>{toastMsg}</span>
        </div>
      )}

      <MobileTabBar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        hasActiveRoom={Boolean(room)}
        roomVoteCount={room ? room.votes.length : 0}
      />
    </div>
  );
}
