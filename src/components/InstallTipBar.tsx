import React, { useState } from 'react';
import { Smartphone, X } from 'lucide-react';

const DISMISS_KEY = 'biren_quna_install_tip_dismissed_v1';

export const InstallTipBar: React.FC = () => {
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return false;
      const isStandalone =
        window.matchMedia?.('(display-mode: standalone)').matches ||
        Boolean((window.navigator as { standalone?: boolean }).standalone);
      return !isStandalone;
    } catch {
      return false;
    }
  });

  if (!visible) return null;

  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);

  return (
    <div className="mobile-install-tip">
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <Smartphone size={15} color="var(--primary)" style={{ flexShrink: 0 }} />
        <span style={{ fontSize: 12, lineHeight: 1.4, color: 'var(--text)' }}>
          {isIOS
            ? '像 App 一样用：点 Safari 底部「分享」→「添加到主屏幕」'
            : '像 App 一样用：点浏览器菜单 →「添加到主屏幕 / 安装应用」'}
        </span>
      </div>
      <button
        type="button"
        aria-label="关闭安装提示"
        onClick={() => {
          setVisible(false);
          try {
            localStorage.setItem(DISMISS_KEY, '1');
          } catch {
            // ignore
          }
        }}
        style={{
          border: 'none',
          background: 'transparent',
          color: 'var(--text-muted)',
          padding: 4,
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
};
