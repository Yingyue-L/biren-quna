import { AdAnalysisResult } from '../types/travel';

interface SignalRule {
  category: string;
  severity: 'high' | 'medium' | 'low';
  weight: number;
  patterns: string[];
  explanation: string;
}

const AD_RULES: SignalRule[] = [
  {
    category: '商业引流 / 民宿领队软广信号',
    severity: 'high',
    weight: 26,
    patterns: [
      '评论区扣',
      '评论区踢',
      '私信发',
      '私信我',
      '管家超贴心',
      '老板人超好',
      '免费接送',
      '包车师傅',
      '纯玩小团',
      '无购物',
      '同款民宿',
      '订房找',
      '链接放评论',
      '拼团',
      '领队超赞',
      '含早含晚',
      '免费旅拍',
    ],
    explanation: '高度常见于民宿置换推广、地接包车软文或跟团引流帖，真实中立性较低。',
  },
  {
    category: '网红滤镜与“平替碰瓷”话术',
    severity: 'medium',
    weight: 16,
    patterns: [
      '小瑞士',
      '小京都',
      '小镰仓',
      '小阿勒泰',
      '小济州岛',
      '小新西兰',
      '小马尔代夫',
      '宫崎骏',
      '闯入漫画',
      '莫奈花园',
      '随手一拍都是大片',
      '原图直出',
      '封神',
      '天花板',
      '绝美',
      '美哭了',
      '人间仙境',
      '现实版绿野仙踪',
    ],
    explanation: '“某某平替”和夸张修辞是重度滤镜/局部构图照骗的高发区，实景常与网图落差巨大。',
  },
  {
    category: '流量模板标题与焦虑种草词',
    severity: 'medium',
    weight: 14,
    patterns: [
      '听劝',
      '闭眼冲',
      '赶紧码住',
      '不火天理难容',
      '后悔没早来',
      '被问爆了',
      '家人们谁懂',
      '宝藏小众',
      '秘境',
      '几乎没人知道',
      '人少景美',
      '保姆级攻略',
      '直接抄作业',
      '别再去',
      '真的绝了',
    ],
    explanation: '典型小红书起号流量话术：越强调“几乎没人知道”，往往越正在被批量投流变网红。',
  },
];

const REALITY_BONUS_PATTERNS = [
  '缺点',
  '劝退',
  '避雷',
  '踩坑',
  '不推荐',
  '一般般',
  '排队',
  '堵车',
  '蚊子多',
  '卫生一般',
  '偏贵',
  '没必要',
  '打车难',
  '阴天不好看',
  '商业化',
  '老破小',
];

const CHECKLIST_DIMENSIONS: { label: string; keywords: string[] }[] = [
  { label: '门到门交通耗时与打车/接驳难度', keywords: ['高铁', '自驾', '小时', '分钟', '打车', '租车', '盘山', '接驳', '公交'] },
  { label: '真实花费与节假日酒店涨价情况', keywords: ['涨价', '溢价', '房价', '酒店', '门票', '人均', '价格', '元', '¥', '块'] },
  { label: '真实客流/排队/拥挤度描述', keywords: ['排队', '堵车', '游客', '人多', '清静', '早去', '错峰', '大巴', '旅行团'] },
  { label: '天气或季节依赖（阴雨天是否翻车）', keywords: ['阴天', '下雨', '晴天', '季节', '冬天', '夏天', '春秋', '温差', '台风', '防晒'] },
  { label: '至少 1 条客观缺点或劝退项', keywords: ['缺点', '劝退', '不足', '一般', '槽点', '避坑', '避雷', '不适合', '蚊虫'] },
];

export const SAMPLE_NOTES: { label: string; tag: string; text: string }[] = [
  {
    label: '典型网红民宿软广示例',
    tag: '高危软广',
    text: '听劝！江浙沪2h逃离计划✨被问爆了的现实版绿野仙踪！简直是江南小瑞士，随手一拍都是大片，原图直出美哭了！！几乎没人知道的宝藏小众秘境，周末闭眼冲！！我们住的半山云端民宿老板人超好，管家超贴心还提供免费接送和免费旅拍，真的绝了不火天理难容！赶紧码住直接抄作业，需要同款民宿定位的评论区扣1，私信发你超详细保姆级攻略！！🔥🔥🔥',
  },
  {
    label: '高滤镜情绪种草帖示例',
    tag: '滤镜偏重',
    text: '别再去人挤人了！这个周末闯入宫崎骏的夏天，海边小镰仓真的封神！人少景美天花板，随便找个咖啡馆坐一下午拍出杂志大片，家人们谁懂啊后悔没早来！建议穿白色连衣裙拍照超出片，冲就完事了！',
  },
  {
    label: '真实干货自费游记示例',
    tag: '真实可信',
    text: '刚从安徽绩溪回来，说点大实话。杭州东高铁 1 小时 15 分钟到绩溪北，但出站后各古村离得远必须租车（日均 130 元），打车非常难等。我们周六住县城酒店 210 元几乎没涨价。上庄古村确实清静没游客，但缺点也很明显：晚上 8 点以后街上基本没啥娱乐，不适合喜欢逛夜市的人。龙川景区商业化偏重且门票性价比一般，不推荐去；下雨天改去绩溪博物馆反而很舒服。',
  },
];

function extractLikelyPlace(text: string): string {
  // 1. Prefer concrete venue / destination suffix patterns without crossing stop-chars
  const suffixMatch = text.match(
    /([^\s，。！？、,!?\n的了我你他这那住去在逛吃玩看是]{2,6}(?:古镇|古村|民宿|海岛|山庄|峡谷|草原|湿地|温泉|景区|书店|岛|山|县|湖|湾))/
  );
  if (suffixMatch && suffixMatch[1]) {
    const cleaned = suffixMatch[1].replace(/^(同款|一家|一座|超火|网红|小众|宝藏)/g, '');
    if (cleaned.length >= 2) return cleaned;
  }

  // 2. Fallback to verb + short proper noun
  const explicitMatch = text.match(
    /(?:刚从|去了|推荐|安利|位于)([\u4e00-\u9fa5]{2,4})/
  );
  if (explicitMatch && explicitMatch[1]) {
    const cleaned = explicitMatch[1].replace(/^(这个|那个|这里|那里|真的|超级|非常|一个)/, '');
    if (cleaned.length >= 2) return cleaned;
  }
  return '该目的地';
}

export function analyzeNoteText(rawText: string): AdAnalysisResult {
  const text = rawText.trim();
  let adScore = 18; // baseline skepticism for social media travel posts
  const matchedSignals: AdAnalysisResult['matchedSignals'] = [];

  for (const rule of AD_RULES) {
    const hits = rule.patterns.filter((p) => text.includes(p));
    if (hits.length > 0) {
      const added = Math.min(rule.weight * 1.6, rule.weight + (hits.length - 1) * 6);
      adScore += added;
      matchedSignals.push({
        category: rule.category,
        severity: rule.severity,
        hits,
        explanation: rule.explanation,
      });
    }
  }

  // Exclamation / emoji density check
  const exclamations = (text.match(/[!！]/g) || []).length;
  const emojiLike = (text.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu) || []).length;
  if (exclamations >= 4 || emojiLike >= 6) {
    adScore += 10;
    matchedSignals.push({
      category: '情绪亢奋标点/表情轰炸',
      severity: 'low',
      hits: [`感叹号 ×${exclamations}`, `Emoji ×${emojiLike}`],
      explanation: '大量感叹号和表情符号常用来掩盖实用干货的匮乏，制造冲动收藏。',
    });
  }

  // Check reality bonus (explicit downsides reduce ad score significantly)
  const realityHits = REALITY_BONUS_PATTERNS.filter((p) => text.includes(p));
  if (realityHits.length >= 2) {
    adScore -= Math.min(28, 12 + realityHits.length * 4);
  } else if (realityHits.length === 1) {
    adScore -= 8;
  } else if (text.length > 40) {
    adScore += 12;
    matchedSignals.push({
      category: '通篇零缺点 / 单向彩虹屁',
      severity: 'medium',
      hits: ['未提及任何缺点或局限'],
      explanation: '任何真实旅游地都有交通、天气、餐饮或住宿短板，只夸不贬极可能是置换软广或照骗。',
    });
  }

  // Missing decision-critical info
  const missingInfo: string[] = [];
  for (const dim of CHECKLIST_DIMENSIONS) {
    const present = dim.keywords.some((kw) => text.includes(kw));
    if (!present) {
      missingInfo.push(dim.label);
    }
  }
  if (missingInfo.length >= 4) {
    adScore += 10;
  }

  adScore = Math.max(5, Math.min(98, Math.round(adScore)));

  let verdict: AdAnalysisResult['verdict'] = 'clean';
  let verdictLabel = '真实度较高 · 可作为参考';
  let summary =
    '这篇内容包含客观信息或主动指出了短板，商业推流痕迹较弱，但出发前仍建议核对近期天气和节假日房价。';

  if (adScore >= 68) {
    verdict = 'suspected_ad';
    verdictLabel = '高度疑似软广 / 重滤镜照骗';
    summary =
      '营销话术或引流特征密集，且刻意回避了真实缺点、交通成本或节假日溢价。千万别单凭这篇直接订房，请先用下方关键词反向验真。';
  } else if (adScore >= 42) {
    verdict = 'mixed';
    verdictLabel = '半真半水 · 滤镜与干货混杂';
    summary =
      '可能有真实去过，但存在一定网红话术包装或遗漏关键劝退信息。建议重点核实阴天实拍与交通接驳成本。';
  }

  const place = extractLikelyPlace(text);
  const reverseSearchQueries = [
    `${place} 避雷 劝退 真实`,
    `${place} 差评 照骗 实拍 无滤镜`,
    `${place} 节假日 堵车 排队 涨价`,
    `${place} 交通 打车 住宿 坑`,
  ];

  return {
    adScore,
    verdict,
    verdictLabel,
    summary,
    matchedSignals,
    missingInfo,
    reverseSearchQueries,
  };
}
