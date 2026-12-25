import { ALL_DESTINATIONS, HOLIDAY_META, scoreDestination } from './scorer';
import { RoomVote, ScoredDestination, SearchFilters, TripRoom, VoteChoice } from '../types/travel';

/**
 * Compact URL payload so static deployments (Vercel / Cloudflare Pages / GitHub Pages)
 * can still share full trip rooms & votes via URL hash without requiring a database!
 */
interface CompactSharePayload {
  v: 1;
  id: string;
  t: string; // title
  c: string; // creatorName
  at: string;
  f: SearchFilters;
  // For curated destinations store only IDs to keep URL short; for AI destinations store full object
  ids: string[];
  ai?: ScoredDestination[];
  votes: RoomVote[];
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeRoomToHash(room: TripRoom): string {
  const curatedIds: string[] = [];
  const aiItems: ScoredDestination[] = [];
  for (const cand of room.candidates) {
    if (cand.source === 'curated' && ALL_DESTINATIONS.some((d) => d.id === cand.destination.id)) {
      curatedIds.push(cand.destination.id);
    } else {
      aiItems.push(cand);
    }
  }
  const payload: CompactSharePayload = {
    v: 1,
    id: room.id,
    t: room.title,
    c: room.creatorName,
    at: room.createdAt,
    f: room.filters,
    ids: curatedIds,
    ...(aiItems.length > 0 ? { ai: aiItems } : {}),
    votes: room.votes,
  };
  return `#/share/${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeRoomFromHash(hash: string): TripRoom | null {
  if (!hash.startsWith('#/share/')) return null;
  try {
    const encoded = hash.slice('#/share/'.length);
    const parsed = JSON.parse(fromBase64Url(encoded)) as CompactSharePayload;
    if (!parsed || parsed.v !== 1 || !parsed.f) return null;

    const candidates: ScoredDestination[] = [];
    for (const id of parsed.ids || []) {
      const found = ALL_DESTINATIONS.find((d) => d.id === id);
      if (found) {
        candidates.push(scoreDestination(found, parsed.f));
      }
    }
    if (parsed.ai && parsed.ai.length > 0) {
      candidates.push(...parsed.ai);
    }

    return {
      id: parsed.id || `url-${Date.now().toString(36)}`,
      title: parsed.t || `${parsed.f.origin}出发 · 避人出行投票`,
      creatorName: parsed.c || '发起人',
      createdAt: parsed.at || new Date().toISOString(),
      filters: parsed.f,
      candidates,
      votes: Array.isArray(parsed.votes) ? parsed.votes : [],
      syncMode: 'url',
    };
  } catch {
    return null;
  }
}

export async function createOrShareRoom(params: {
  title: string;
  creatorName: string;
  filters: SearchFilters;
  candidates: ScoredDestination[];
}): Promise<{ room: TripRoom; shareUrl: string }> {
  const baseRoom: TripRoom = {
    id: `r${Math.random().toString(36).slice(2, 8)}`,
    title: params.title,
    creatorName: params.creatorName || '发起人',
    createdAt: new Date().toISOString(),
    filters: params.filters,
    candidates: params.candidates,
    votes: [],
    syncMode: 'url',
  };

  // Try real backend room sync first (works locally via `npm start` or deployed Node/Serverless backend)
  try {
    const resp = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(baseRoom),
    });
    if (resp.ok && resp.headers.get('content-type')?.includes('application/json')) {
      const saved = (await resp.json()) as TripRoom;
      const room: TripRoom = { ...saved, syncMode: 'server' };
      const origin = window.location.origin + window.location.pathname;
      return { room, shareUrl: `${origin}#/room/${room.id}` };
    }
  } catch {
    // Graceful static fallback below
  }

  const hash = encodeRoomToHash(baseRoom);
  const origin = window.location.origin + window.location.pathname;
  return { room: baseRoom, shareUrl: `${origin}${hash}` };
}

export async function fetchServerRoom(roomId: string): Promise<TripRoom | null> {
  try {
    const resp = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`);
    if (!resp.ok || !resp.headers.get('content-type')?.includes('application/json')) return null;
    const data = (await resp.json()) as TripRoom;
    return { ...data, syncMode: 'server' };
  } catch {
    return null;
  }
}

export async function submitRoomVote(
  room: TripRoom,
  voteInput: { voterName: string; destinationId: string; choice: VoteChoice; comment: string }
): Promise<{ room: TripRoom; shareUrl: string }> {
  const newVote: RoomVote = {
    id: `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    voterName: voteInput.voterName.trim() || '同行伙伴',
    destinationId: voteInput.destinationId,
    choice: voteInput.choice,
    comment: voteInput.comment.trim(),
    createdAt: new Date().toISOString(),
  };

  if (room.syncMode === 'server') {
    try {
      const resp = await fetch(`/api/rooms/${encodeURIComponent(room.id)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newVote),
      });
      if (resp.ok && resp.headers.get('content-type')?.includes('application/json')) {
        const updated = (await resp.json()) as TripRoom;
        const origin = window.location.origin + window.location.pathname;
        return {
          room: { ...updated, syncMode: 'server' },
          shareUrl: `${origin}#/room/${updated.id}`,
        };
      }
    } catch {
      // Fallback to local URL state update
    }
  }

  // Upsert by voterName + destinationId so one person can change their mind cleanly
  const filteredVotes = room.votes.filter(
    (v) => !(v.voterName === newVote.voterName && v.destinationId === newVote.destinationId)
  );
  const updatedRoom: TripRoom = {
    ...room,
    votes: [...filteredVotes, newVote],
  };
  const hash = encodeRoomToHash(updatedRoom);
  const origin = window.location.origin + window.location.pathname;
  return { room: updatedRoom, shareUrl: `${origin}${hash}` };
}

export function buildWechatSummaryText(room: TripRoom, shareUrl: string): string {
  const holidayLabel = HOLIDAY_META[room.filters.holidayType].label;
  const datePart =
    room.filters.days === 1 && room.filters.startDate
      ? `${room.filters.startDate.slice(5)} 当天往返（1天0晚）`
      : room.filters.startDate && room.filters.endDate
        ? `${room.filters.startDate.slice(5)} 至 ${room.filters.endDate.slice(5)}（${room.filters.days}天）`
        : `${holidayLabel} ${room.filters.days}天`;
  const lines: string[] = [
    `🌿【${room.title}】避人出行投票`,
    `📍 ${room.filters.origin}出发 · ${datePart} · 过滤网红溢价与软广`,
    '',
  ];

  room.candidates.forEach((item, idx) => {
    const d = item.destination;
    const goCount = room.votes.filter((v) => v.destinationId === d.id && v.choice === 'go').length;
    const voteSuffix = goCount > 0 ? `（🔥已有 ${goCount} 人想冲）` : '';
    lines.push(`${idx + 1}. ${d.name}${voteSuffix}`);
    lines.push(
      `   清静分 ${item.quietIndex}/100 ｜ 交通 ${item.access.durationHours}h ｜ 酒店约 ¥${item.effectiveHotelPrice}/晚 (+${item.hotelPremiumPct}%)`
    );
    lines.push(`   ✅ 亮点：${d.pros[0]}`);
    lines.push(`   ⚠️ 劝退：${d.cons[0]}`);
    lines.push('');
  });

  lines.push(`👇 点开链接看完整顺路行程 & 投票表态：`);
  lines.push(shareUrl);
  return lines.join('\n');
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';
  for (const ch of chars) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length === maxLines) {
        lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + '…';
        return lines;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Generates a crisp 2x retina PNG decision poster directly on Canvas
 * so the user can save and send it straight into a WeChat group!
 */
export function generateDecisionPosterDataUrl(room: TripRoom): string {
  const width = 900;
  const cardHeight = 295;
  const headerHeight = 200;
  const footerHeight = 96;
  const gap = 22;
  const height = headerHeight + room.candidates.length * (cardHeight + gap) + footerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Paper background
  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(0, 0, width, height);

  // Header banner
  ctx.fillStyle = '#1F4E43';
  ctx.fillRect(0, 0, width, headerHeight);

  // Subtle decorative mountain silhouette in header
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.moveTo(520, headerHeight);
  ctx.lineTo(660, 58);
  ctx.lineTo(760, 140);
  ctx.lineTo(830, 82);
  ctx.lineTo(width, headerHeight);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#D9B68C';
  ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('OFFPEAK · 避人去哪 · 群出行决策卡', 48, 56);

  ctx.fillStyle = '#FAF8F4';
  ctx.font = '700 38px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  const titleLines = wrapText(ctx, room.title, width - 96, 1);
  ctx.fillText(titleLines[0] || room.title, 48, 112);

  const holidayLabel = HOLIDAY_META[room.filters.holidayType].label;
  const dateText =
    room.filters.days === 1 && room.filters.startDate
      ? `${room.filters.startDate.slice(5)} 当天往返`
      : room.filters.startDate && room.filters.endDate
        ? `${room.filters.startDate.slice(5)}–${room.filters.endDate.slice(5)}（${room.filters.days}天）`
        : `${holidayLabel} ${room.filters.days}天`;
  ctx.fillStyle = 'rgba(250,248,244,0.82)';
  ctx.font = '400 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(
    `${room.filters.origin}出发 · ${dateText} · 发起人：${room.creatorName} · 已过滤网红高溢价地`,
    48,
    158
  );

  // Cards
  let cursorY = headerHeight + 28;
  room.candidates.forEach((item, index) => {
    const d = item.destination;
    const x = 40;
    const w = width - 80;

    // Shadow & card body
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E4DFD5';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, x, cursorY, w, cardHeight, 20);
    ctx.fill();
    ctx.stroke();

    // Option number pill
    ctx.fillStyle = '#1F4E43';
    drawRoundedRect(ctx, x + 24, cursorY + 24, 96, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#FAF8F4';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`方案 0${index + 1}`, x + 41, cursorY + 48);

    // Quiet score badge on top right
    ctx.fillStyle = '#EEF5F1';
    drawRoundedRect(ctx, x + w - 180, cursorY + 22, 156, 42, 12);
    ctx.fill();
    ctx.fillStyle = '#1F4E43';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(`清静分 ${item.quietIndex}`, x + w - 160, cursorY + 50);

    // Destination title
    ctx.fillStyle = '#1D2421';
    ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(d.name, x + 136, cursorY + 51);

    // Metrics strip
    ctx.fillStyle = '#57625D';
    ctx.font = '500 19px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const modeLabel =
      item.access.mode === 'hsr' ? '高铁直达' : item.access.mode === 'drive' ? '自驾' : '高铁+接驳';
    const goVotes = room.votes.filter((v) => v.destinationId === d.id && v.choice === 'go').length;
    ctx.fillText(
      `🚆 ${modeLabel} ${item.access.durationHours}h   ·   🏨 约¥${item.effectiveHotelPrice}/晚 (溢价 +${item.hotelPremiumPct}%)   ·   💰 日均¥${d.metrics.budgetPerPersonPerDay}${goVotes > 0 ? `   ·   🔥${goVotes}票想冲` : ''}`,
      x + 24,
      cursorY + 95
    );

    // Divider
    ctx.strokeStyle = '#EFECE6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 24, cursorY + 114);
    ctx.lineTo(x + w - 24, cursorY + 114);
    ctx.stroke();

    // Pros
    ctx.fillStyle = '#1F4E43';
    ctx.font = '700 19px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('推荐理由', x + 24, cursorY + 148);

    ctx.fillStyle = '#2C3632';
    ctx.font = '400 19px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const proLines = wrapText(ctx, `• ${d.pros[0]}`, w - 140, 2);
    proLines.forEach((line, i) => {
      ctx.fillText(line, x + 120, cursorY + 148 + i * 28);
    });

    // Cons (the honest part!)
    const conStartY = cursorY + 214;
    ctx.fillStyle = '#B84A32';
    ctx.font = '700 19px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('真实劝退', x + 24, conStartY);

    ctx.fillStyle = '#4B3A36';
    ctx.font = '400 19px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const conLines = wrapText(ctx, `• ${d.cons[0]}`, w - 140, 2);
    conLines.forEach((line, i) => {
      ctx.fillText(line, x + 120, conStartY + i * 28);
    });

    cursorY += cardHeight + gap;
  });

  // Footer
  ctx.fillStyle = '#737D78';
  ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText('群里直接回复「1 / 2 / 3」或点分享链接投票 · 由「避人去哪 OffPeak」生成', 48, height - 38);

  return canvas.toDataURL('image/png');
}
