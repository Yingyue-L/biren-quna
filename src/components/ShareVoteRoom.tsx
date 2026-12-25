import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Link2,
  MessageSquareText,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import { ScoredDestination, TripRoom, VoteChoice } from '../types/travel';
import { HOLIDAY_META } from '../engine/scorer';
import {
  buildWechatSummaryText,
  generateDecisionPosterDataUrl,
  submitRoomVote,
} from '../engine/shareCodec';

interface ShareVoteRoomProps {
  room: TripRoom | null;
  shareUrl: string;
  onRoomUpdated: (room: TripRoom, shareUrl: string) => void;
  onRefreshRoom: () => Promise<void>;
  onInspectItinerary: (item: ScoredDestination) => void;
  onOpenWorkshop: (item: ScoredDestination) => void;
  onCopyText: (text: string, msg: string) => void;
  onBackToDiscover: () => void;
}

const CHOICE_META: Record<VoteChoice, { label: string; short: string; score: number }> = {
  go: { label: '🔥 我想冲', short: '想冲', score: 2 },
  maybe: { label: '🤔 可以备选', short: '备选', score: 1 },
  pass: { label: '🙅 劝退我了', short: '劝退', score: -1 },
};

export const ShareVoteRoom: React.FC<ShareVoteRoomProps> = ({
  room,
  shareUrl,
  onRoomUpdated,
  onRefreshRoom,
  onInspectItinerary,
  onOpenWorkshop,
  onCopyText,
  onBackToDiscover,
}) => {
  const [voterName, setVoterName] = useState<string>(() => {
    try {
      return localStorage.getItem('biren_quna_nickname') || '';
    } catch {
      return '';
    }
  });
  const [draftChoices, setDraftChoices] = useState<Record<string, VoteChoice>>({});
  const [draftComments, setDraftComments] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [justVotedUrlMode, setJustVotedUrlMode] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Auto-poll every 6 seconds when in server-synced room mode
  useEffect(() => {
    if (!room || room.syncMode !== 'server') return;
    const timer = window.setInterval(() => {
      onRefreshRoom();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [room?.id, room?.syncMode, onRefreshRoom]);

  if (!room) {
    return (
      <section className="panel" style={{ textAlign: 'center', padding: '44px 20px' }}>
        <Users size={42} style={{ color: 'var(--primary)', marginBottom: 12 }} />
        <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>还没有正在进行的群投票房间</h2>
        <p style={{ color: 'var(--text-secondary)', maxWidth: 460, margin: '0 auto 20px', fontSize: 14 }}>
          先在「找冷门去处」里筛出 3 个风格不同的反网红方案，点一下「发起群投票 / 分享给朋友」，就能拿到可发微信群的投票链接和高清决策长图。
        </p>
        <button type="button" className="btn btn-primary" onClick={onBackToDiscover}>
          去筛 3 个反网红方案
        </button>
      </section>
    );
  }

  const holidayLabel = HOLIDAY_META[room.filters.holidayType]?.label || '周末';

  const getStats = (destId: string) => {
    const list = room.votes.filter((v) => v.destinationId === destId);
    const go = list.filter((v) => v.choice === 'go').length;
    const maybe = list.filter((v) => v.choice === 'maybe').length;
    const pass = list.filter((v) => v.choice === 'pass').length;
    const points = go * 2 + maybe * 1 - pass;
    return { list, go, maybe, pass, points };
  };

  const maxPoints = Math.max(
    2,
    ...room.candidates.map((c) => Math.max(0, getStats(c.destination.id).points))
  );

  const uniqueVoters = Array.from(new Set(room.votes.map((v) => v.voterName)));

  const handleVote = async (destId: string) => {
    const name = voterName.trim() || '匿名伙伴';
    const choice = draftChoices[destId] || 'go';
    const comment = draftComments[destId] || '';

    try {
      localStorage.setItem('biren_quna_nickname', name);
    } catch {
      // ignore
    }

    setSubmittingId(destId);
    try {
      const res = await submitRoomVote(room, {
        voterName: name,
        destinationId: destId,
        choice,
        comment,
      });
      onRoomUpdated(res.room, res.shareUrl);
      if (res.room.syncMode === 'url') {
        setJustVotedUrlMode(true);
      }
      setDraftComments((prev) => ({ ...prev, [destId]: '' }));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleGeneratePoster = () => {
    const dataUrl = generateDecisionPosterDataUrl(room);
    setPosterUrl(dataUrl);
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshRoom();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Share Header Banner */}
      <section className="share-banner">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, opacity: 0.9, marginBottom: 6 }}>
              <span
                style={{
                  background: 'rgba(255,255,255,0.18)',
                  padding: '3px 9px',
                  borderRadius: 999,
                  fontWeight: 700,
                }}
              >
                {room.syncMode === 'server' ? '● 实时同步房间（多人自动更新）' : '🔗 零后端分享链接模式'}
              </span>
              <span>发起人：{room.creatorName}</span>
              <span>已表态：{uniqueVoters.length} 人</span>
            </div>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 850 }}>{room.title}</h2>
            <div style={{ fontSize: 13.5, opacity: 0.88, marginTop: 4 }}>
              {room.filters.origin}出发 · {holidayLabel} {room.filters.days}天 · 单程 ≤ {room.filters.maxHours}h
            </div>
          </div>

          {room.syncMode === 'server' && (
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
              onClick={handleManualRefresh}
              disabled={refreshing}
            >
              <RefreshCw size={14} />
              {refreshing ? '刷新中…' : '刷新票数'}
            </button>
          )}
        </div>

        {/* 微信分享 3 件套 */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: '#FAF8F4', color: '#1F4E43' }}
            onClick={() => onCopyText(shareUrl, '投票链接已复制！发微信群里朋友点开就能选')}
          >
            <Link2 size={15} />
            复制投票链接
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: '#D98A5F', color: '#fff' }}
            onClick={() =>
              onCopyText(buildWechatSummaryText(room, shareUrl), '微信群对比文案已复制，去群里直接粘贴吧！')
            }
          >
            <MessageSquareText size={15} />
            复制群聊速览文案
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', borderColor: 'rgba(255,255,255,0.32)' }}
            onClick={handleGeneratePoster}
          >
            <ImageIcon size={15} />
            生成高清决策海报图
          </button>
        </div>

        {justVotedUrlMode && room.syncMode === 'url' && (
          <div
            style={{
              background: 'rgba(255, 248, 232, 0.16)',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              borderRadius: 12,
              padding: '10px 12px',
              fontSize: 13,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span>
              ✅ 你的投票已写入当前链接！当前为纯静态零服务器模式，点右侧按钮把「含你投票的新链接」发回群里即可接龙：
            </span>
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: '#fff', color: '#1F4E43' }}
              onClick={() => onCopyText(shareUrl, '含你投票的新链接已复制！发回微信群接龙')}
            >
              <Copy size={14} />
              复制我的接龙链接
            </button>
          </div>
        )}
      </section>

      {/* Poster Preview */}
      {posterUrl && (
        <section className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong style={{ fontSize: 15 }}>高清决策海报已生成（长按图片保存或点右侧下载）</strong>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                发微信群里大家一眼看完 3 个方案的清静分、溢价和真实劝退点
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <a
                href={posterUrl}
                download={`避人去哪-${room.filters.origin}出发决策卡.png`}
                className="btn btn-primary btn-sm"
              >
                <Download size={14} />
                下载 PNG 海报
              </a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPosterUrl('')}>
                收起预览
              </button>
            </div>
          </div>
          <img
            src={posterUrl}
            alt="避人去哪决策海报"
            style={{
              width: '100%',
              maxWidth: 520,
              display: 'block',
              margin: '0 auto',
              borderRadius: 14,
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-md)',
            }}
          />
        </section>
      )}

      {/* Consensus Leaderboard */}
      <section className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>全员意向进度</h3>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              🔥想冲 +2 分 · 🤔备选 +1 分 · 🙅劝退 -1 分
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label htmlFor="voter-nick" style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
              你的昵称：
            </label>
            <input
              id="voter-nick"
              type="text"
              className="text-input"
              style={{ width: 150, padding: '7px 11px' }}
              placeholder="例如：阿明 / 小林"
              value={voterName}
              onChange={(e) => setVoterName(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          {room.candidates.map((cand, i) => {
            const st = getStats(cand.destination.id);
            const pct = Math.max(6, Math.min(100, Math.round((Math.max(0, st.points) / maxPoints) * 100)));
            return (
              <div key={cand.destination.id} style={{ display: 'grid', gap: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 700 }}>
                  <span>
                    0{i + 1}. {cand.destination.name}
                  </span>
                  <span style={{ color: 'var(--primary)' }}>
                    🔥{st.go} · 🤔{st.maybe} · 🙅{st.pass}（共 {st.points} 分）
                  </span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Voting Cards */}
      <section className="vote-grid">
        {room.candidates.map((item, idx) => {
          const d = item.destination;
          const stats = getStats(d.id);
          const selectedChoice = draftChoices[d.id] || 'go';
          const commentVal = draftComments[d.id] || '';

          return (
            <div key={d.id} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <span className="tag-pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                    方案 0{idx + 1} · 清静分 {item.quietIndex}
                  </span>
                  <h3 style={{ margin: '6px 0 2px', fontSize: 17, fontWeight: 850 }}>{d.name}</h3>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    交通 {item.access.durationHours}h · 酒店 ¥{item.effectiveHotelPrice}/晚 (+{item.hotelPremiumPct}%)
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onInspectItinerary(item)}
                  >
                    行程
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => onOpenWorkshop(item)}
                  >
                    去广精编
                  </button>
                </div>
              </div>

              <div className="truth-box cons" style={{ padding: '9px 11px', fontSize: 12.5 }}>
                <strong style={{ color: 'var(--danger)' }}>先看劝退：</strong>
                {d.cons[0]}
              </div>

              {/* Choice selector */}
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  给这个方案表态：
                </div>
                <div className="vote-choice-group">
                  {(['go', 'maybe', 'pass'] as VoteChoice[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`vote-choice-btn ${selectedChoice === c ? `active-${c}` : ''}`}
                      onClick={() => setDraftChoices((prev) => ({ ...prev, [d.id]: c }))}
                    >
                      {CHOICE_META[c].label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="text-input"
                  style={{ padding: '8px 10px', fontSize: 13 }}
                  placeholder="附一句看法或顾虑（可选）"
                  value={commentVal}
                  onChange={(e) => setDraftComments((prev) => ({ ...prev, [d.id]: e.target.value }))}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleVote(d.id)}
                  disabled={submittingId === d.id}
                >
                  {submittingId === d.id ? <Check size={14} /> : <Send size={14} />}
                  投票
                </button>
              </div>

              {/* Existing votes list */}
              <div style={{ borderTop: '1px dashed var(--border)', paddingTop: 10, display: 'grid', gap: 7 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
                  大家的表态（{stats.list.length}）
                </div>
                {stats.list.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    还没人表态，发到群里让朋友点一下吧
                  </div>
                ) : (
                  stats.list.map((v) => (
                    <div
                      key={v.id}
                      style={{
                        background: 'var(--bg)',
                        borderRadius: 10,
                        padding: '7px 10px',
                        fontSize: 12.5,
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div>
                        <strong>{v.voterName}</strong>
                        <span
                          style={{
                            marginLeft: 6,
                            fontWeight: 700,
                            color:
                              v.choice === 'go'
                                ? 'var(--primary)'
                                : v.choice === 'maybe'
                                  ? 'var(--amber)'
                                  : 'var(--danger)',
                          }}
                        >
                          {CHOICE_META[v.choice].label}
                        </span>
                        {v.comment && (
                          <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>“{v.comment}”</div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
