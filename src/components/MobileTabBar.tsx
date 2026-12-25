import React from 'react';
import { CalendarHeart, Compass, Filter, LucideIcon, ShieldAlert, Users } from 'lucide-react';
import { ActiveTab } from './Header';

interface MobileTabBarProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  hasActiveRoom: boolean;
  roomVoteCount: number;
}

const ITEMS: { id: ActiveTab; label: string; icon: LucideIcon }[] = [
  { id: 'discover', label: '找去处', icon: Compass },
  { id: 'events', label: '活动', icon: CalendarHeart },
  { id: 'workshop', label: '精编', icon: Filter },
  { id: 'room', label: '群投票', icon: Users },
  { id: 'inspector', label: '鉴广', icon: ShieldAlert },
];

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeTab,
  onChangeTab,
  hasActiveRoom,
  roomVoteCount,
}) => {
  return (
    <nav className="mobile-tabbar" aria-label="手机底部主导航">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`mobile-tab-item ${active ? 'active' : ''}`}
            onClick={() => {
              onChangeTab(item.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span className="mobile-tab-icon-wrap">
              <Icon size={20} />
              {item.id === 'room' && hasActiveRoom && (
                <span className="mobile-tab-dot">
                  {roomVoteCount > 0 ? roomVoteCount : ''}
                </span>
              )}
            </span>
            <span className="mobile-tab-label">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
