import React, { useEffect, useState } from 'react';
import { Globe, KeyRound, Save, X } from 'lucide-react';
import { AISettings, WebSearchProvider } from '../types/travel';

interface SettingsModalProps {
  open: boolean;
  settings: AISettings;
  onSave: (next: AISettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, settings, onSave, onClose }) => {
  const [draft, setDraft] = useState<AISettings>(settings);

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  if (!open) return null;

  const applyPreset = (preset: 'deepseek' | 'gemini' | 'custom') => {
    if (preset === 'deepseek') {
      setDraft({
        ...draft,
        provider: 'openai_compat',
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        searchProvider: draft.searchProvider === 'gemini_grounding' ? 'none' : draft.searchProvider,
      });
    } else if (preset === 'gemini') {
      setDraft({
        ...draft,
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        searchProvider: 'gemini_grounding',
      });
    } else {
      setDraft({
        ...draft,
        provider: 'openai_compat',
        searchProvider: draft.searchProvider === 'gemini_grounding' ? 'none' : draft.searchProvider,
      });
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <KeyRound size={13} />
              AI 大脑 + 可选实时联网搜索
            </div>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 850 }}>AI 实时挖掘引擎设置</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ gap: 14 }}>
          <div
            style={{
              background: 'var(--primary-soft)',
              border: '1px solid var(--primary-border)',
              borderRadius: 12,
              padding: '10px 12px',
              fontSize: 13,
              color: 'var(--text)',
              lineHeight: 1.55,
            }}
          >
            <strong>不填 Key 也能用！</strong> 内置 24 个全国反网红去处 + <strong>免 Key 免费周末实时天气</strong> + 软广质检 + 群投票均开箱即用。填入 DeepSeek（极便宜、中文县城知识极强）可把选点扩到全国上千县镇；再挂载联网搜索即可实时核查近 30 天封山/暴涨/避雷。Key 仅存本机浏览器。
          </div>

          <div>
            <div className="filter-block-label">一键预设大模型</div>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${
                  draft.provider === 'openai_compat' && draft.baseUrl.includes('deepseek') ? 'active' : ''
                }`}
                onClick={() => applyPreset('deepseek')}
              >
                DeepSeek（推荐）
              </button>
              <button
                type="button"
                className={`segmented-btn ${draft.provider === 'gemini' ? 'active' : ''}`}
                onClick={() => applyPreset('gemini')}
              >
                Gemini（自带联网）
              </button>
              <button
                type="button"
                className={`segmented-btn ${
                  draft.provider === 'openai_compat' && !draft.baseUrl.includes('deepseek') ? 'active' : ''
                }`}
                onClick={() => applyPreset('custom')}
              >
                其他兼容接口
              </button>
            </div>
          </div>

          {draft.provider === 'openai_compat' && (
            <div>
              <div className="filter-block-label">Base URL</div>
              <input
                type="text"
                className="text-input"
                value={draft.baseUrl}
                onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                placeholder="https://api.deepseek.com/v1"
              />
            </div>
          )}

          <div className="filter-row-two">
            <div>
              <div className="filter-block-label">模型名</div>
              <input
                type="text"
                className="text-input"
                value={draft.model}
                onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                placeholder={draft.provider === 'gemini' ? 'gemini-2.5-flash' : 'deepseek-chat'}
              />
            </div>
            <div>
              <div className="filter-block-label">
                <span>大模型 API Key</span>
                <span className="filter-block-hint">仅存本机</span>
              </div>
              <input
                type="password"
                className="text-input"
                value={draft.apiKey}
                onChange={(e) =>
                  setDraft({ ...draft, apiKey: e.target.value, enabled: Boolean(e.target.value) })
                }
                placeholder={draft.provider === 'gemini' ? 'AIza...' : 'sk-...'}
              />
            </div>
          </div>

          {/* Live Web Search Integration */}
          <div className="day-card" style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13.5, color: 'var(--primary)' }}>
              <Globe size={15} />
              实时联网避雷搜索（让 DeepSeek 知道近 30 天封山/暴涨/差评）
            </div>

            {draft.provider === 'gemini' ? (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={draft.searchProvider === 'gemini_grounding'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      searchProvider: e.target.checked ? 'gemini_grounding' : 'none',
                    })
                  }
                />
                <span>开启 Gemini Google Search Grounding（无需额外搜索 Key，自动核验最新网情）</span>
              </label>
            ) : (
              <>
                <div className="segmented">
                  {(
                    [
                      { id: 'none', label: '不挂载联网' },
                      { id: 'bocha', label: '博查搜索(国内强)' },
                      { id: 'tavily', label: 'Tavily(免费额度)' },
                    ] as { id: WebSearchProvider; label: string }[]
                  ).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      className={`segmented-btn ${draft.searchProvider === sp.id ? 'active' : ''}`}
                      onClick={() => setDraft({ ...draft, searchProvider: sp.id })}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
                {draft.searchProvider !== 'none' && (
                  <div>
                    <div className="filter-block-label" style={{ marginBottom: 5 }}>
                      <span>{draft.searchProvider === 'bocha' ? '博查 Bocha API Key' : 'Tavily API Key'}</span>
                      <span className="filter-block-hint">推荐前自动先搜近30天避雷与涨价</span>
                    </div>
                    <input
                      type="password"
                      className="text-input"
                      value={draft.searchApiKey}
                      onChange={(e) => setDraft({ ...draft, searchApiKey: e.target.value })}
                      placeholder={draft.searchProvider === 'bocha' ? 'sk-...' : 'tvly-...'}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4 }}>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
            >
              <Save size={15} />
              保存配置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
