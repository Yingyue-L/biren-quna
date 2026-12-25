import React from 'react';
import { CalendarHeart, Compass, Filter, Mountain, ShieldAlert, SlidersHorizontal, Users } from 'lucide-react';
import { AISettings } from '../types/travel';

export type ActiveTab = 'discover' | 'events' | 'workshop' | 'room' | 'inspector';

interface HeaderProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  roomVoteCount: number;
  hasActiveRoom: boolean;
  aiSettings: AISettings;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onChangeTab,
  roomVoteCount,
  hasActiveRoom,
  aiSettings,
  onOpenSettings,
}) => {
  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <div className="brand" onClick={() => onChangeTab('discover')}>
          <div className="brand-mark">
            <Mountain size={20} />
          </div>
          <div>
            <div className="brand-title">避人去哪 · OffPeak</div>
            <div className="brand-sub">反网红 · 去软广 · 群投票出行决策</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="主导航">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'discover' ? 'active' : ''}`}
            onClick={() => onChangeTab('discover')}
          >
            <Compass size={15} />
            找去处
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'events' ? 'active' : ''}`}
            onClick={() => onChangeTab('events')}
          >
            <CalendarHeart size={15} />
            当地活动
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'workshop' ? 'active' : ''}`}
            onClick={() => onChangeTab('workshop')}
          >
            <Filter size={15} />
            去广精编
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'room' ? 'active' : ''}`}
            onClick={() => onChangeTab('room')}
          >
            <Users size={15} />
            群投票
            {hasActiveRoom && (
              <span className="badge-count">{roomVoteCount > 0 ? `${roomVoteCount}票` : '已开'}</span>
            )}
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'inspector' ? 'active' : ''}`}
            onClick={() => onChangeTab('inspector')}
          >
            <ShieldAlert size={15} />
            单帖鉴广
          </button>
        </nav>

        <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenSettings}>
          <SlidersHorizontal size={14} />
          {aiSettings.apiKey ? 'AI 已配置' : 'AI 引擎'}
        </button>
      </div>
    </header>
  );
};
