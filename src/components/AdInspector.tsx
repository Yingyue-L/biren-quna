import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Copy, Search, ShieldAlert, Sparkles } from 'lucide-react';
import { AISettings, AdAnalysisResult } from '../types/travel';
import { SAMPLE_NOTES, analyzeNoteText } from '../engine/adDetector';
import { runAIAdCritique } from '../engine/aiClient';

interface AdInspectorProps {
  aiSettings: AISettings;
  onCopyText: (text: string, msg: string) => void;
  onOpenSettings: () => void;
}

export const AdInspector: React.FC<AdInspectorProps> = ({
  aiSettings,
  onCopyText,
  onOpenSettings,
}) => {
  const [text, setText] = useState<string>('');
  const [result, setResult] = useState<AdAnalysisResult | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');

  const handleAnalyze = (input?: string) => {
    const target = (input ?? text).trim();
    if (!target) return;
    setAiError('');
    setResult(analyzeNoteText(target));
  };

  const handleAICritique = async () => {
    if (!result || !text.trim()) return;
    setAiLoading(true);
    setAiError('');
    try {
      const { critique, liveEvidenceCount } = await runAIAdCritique(text, result, aiSettings);
      setResult({ ...result, aiNote: critique, liveEvidenceCount });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 点评失败');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <section className="panel">
        <div style={{ marginBottom: 14 }}>
          <div className="hero-eyebrow" style={{ marginBottom: 8 }}>
            <ShieldAlert size={14} />
            专治小红书软广、民宿置换与重度滤镜照骗
          </div>
          <h2 style={{ margin: '0 0 6px', fontSize: 21, fontWeight: 850 }}>小红书笔记 · 去软广质检台</h2>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)' }}>
            刷到心动的旅游攻略但拿不准是不是广子？把标题和正文粘贴进来，秒查营销话术密度、刻意隐瞒的决策盲区，并自动生成去差评区反向验真的搜索词。
          </p>
        </div>

        {/* Sample quick buttons */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-muted)' }}>点一下试玩示例：</span>
          {SAMPLE_NOTES.map((sample) => (
            <button
              key={sample.label}
              type="button"
              className="chip"
              onClick={() => {
                setText(sample.text);
                handleAnalyze(sample.text);
              }}
            >
              {sample.label}（{sample.tag}）
            </button>
          ))}
        </div>

        <textarea
          className="text-area"
          rows={6}
          placeholder="把小红书/某音的旅游笔记标题、正文粘贴到这里…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12, justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleAnalyze()}
              disabled={!text.trim()}
            >
              <Search size={15} />
              开始鉴广拆解
            </button>
            {text && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setText('');
                  setResult(null);
                  setAiError('');
                }}
              >
                清空
              </button>
            )}
          </div>

          {result && (
            <button
              type="button"
              className="btn btn-soft"
              onClick={handleAICritique}
              disabled={aiLoading}
            >
              <Sparkles size={15} />
              {aiLoading ? 'AI 正在毒舌拆解…' : '追加 AI 毒舌深评'}
            </button>
          )}
        </div>

        {aiError && (
          <div
            style={{
              marginTop: 12,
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
            <span>{aiError}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenSettings}>
              去配 AI Key
            </button>
          </div>
        )}
      </section>

      {result && (
        <section className="panel" style={{ display: 'grid', gap: 18 }}>
          {/* Verdict Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
            <div
              className={`score-ring ${
                result.verdict === 'clean'
                  ? 'score-clean'
                  : result.verdict === 'mixed'
                    ? 'score-mixed'
                    : 'score-suspected'
              }`}
            >
              <div style={{ textAlign: 'center', lineHeight: 1.05 }}>
                <div>{result.adScore}</div>
                <div style={{ fontSize: 11, fontWeight: 700 }}>软广风险</div>
              </div>
            </div>

            <div style={{ flex: 1, minWidth: 240 }}>
              <div style={{ fontSize: 19, fontWeight: 850, marginBottom: 4 }}>{result.verdictLabel}</div>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                {result.summary}
              </div>
            </div>
          </div>

          {result.aiNote && (
            <div className="truth-box pros">
              <div className="truth-title">
                <Sparkles size={14} />
                AI 毒舌防坑深评
                {result.liveEvidenceCount && result.liveEvidenceCount > 0 ? (
                  <span className="tag-pill" style={{ background: '#fff', color: 'var(--primary)', marginLeft: 4 }}>
                    已联网核验 {result.liveEvidenceCount} 条全网反馈
                  </span>
                ) : null}
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.6 }}>{result.aiNote}</div>
            </div>
          )}

          {/* Matched Signals */}
          <div className="filter-row-two">
            <div className="day-card">
              <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                {result.matchedSignals.length > 0 ? (
                  <>
                    <AlertTriangle size={16} style={{ color: 'var(--danger)' }} />
                    检测到的套路 / 异常信号（{result.matchedSignals.length}）
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} style={{ color: 'var(--primary)' }} />
                    未触发高危软广信号
                  </>
                )}
              </div>

              {result.matchedSignals.length === 0 ? (
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  这篇笔记克制且无明显推广引流话术，属于相对健康的攻略表达。
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {result.matchedSignals.map((sig, i) => (
                    <div
                      key={i}
                      style={{
                        background: '#fff',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: '10px 12px',
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 13.5, color: sig.severity === 'high' ? 'var(--danger)' : 'var(--amber)' }}>
                        {sig.category}
                      </div>
                      <div className="tags-row" style={{ margin: '6px 0' }}>
                        {sig.hits.map((h) => (
                          <span
                            key={h}
                            className="tag-pill"
                            style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}
                          >
                            「{h}」
                          </span>
                        ))}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{sig.explanation}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Missing decision info + Reverse Search */}
            <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
              <div className="day-card">
                <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 8 }}>
                  刻意没告诉你的关键信息（{result.missingInfo.length} 项盲区）
                </div>
                {result.missingInfo.length === 0 ? (
                  <div style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 600 }}>
                    ✅ 交通、花费、拥挤度、天气与短板都基本交代了，信息完整度很高！
                  </div>
                ) : (
                  <ul className="truth-list" style={{ fontSize: 13 }}>
                    {result.missingInfo.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="day-card">
                <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 8 }}>
                  去小红书 / 高德反向验真（点一下复制）
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {result.reverseSearchQueries.map((q) => (
                    <button
                      key={q}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ justifyContent: 'space-between', width: '100%' }}
                      onClick={() => onCopyText(q, `已复制反向搜索词：「${q}」`)}
                    >
                      <span>🔍 {q}</span>
                      <Copy size={13} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
