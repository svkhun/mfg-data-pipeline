import React, { useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Volume2, VolumeX, RefreshCw } from 'lucide-react';
import { StreamActivity, Delivery, StreamConnection } from './StreamActivity';
import { audioAlert } from '../utils/audioAlert';
import { useLanguage } from '../context/LanguageContext';

export type PageTab = 'home' | 'monitor' | 'analytics' | 'operations';

interface NavbarProps {
  connection: StreamConnection;
  lastDelivery: Delivery | null;
  receiving: boolean;
  onOpenFeed: () => void;
  selectedLine: string;
  onSelectLine: (line: string) => void;
  onRefreshAll: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ connection, receiving, lastDelivery, onOpenFeed, selectedLine, onSelectLine, onRefreshAll }) => {
  const { lang, setLang, t } = useLanguage();
  const [soundOn, setSoundOn] = useState(false);
  const chromeRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const chrome = chromeRef.current;
    if (!chrome) return;
    const updateHeight = () => {
      document.documentElement.style.setProperty('--chrome-height', `${chrome.offsetHeight}px`);
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(chrome);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--chrome-height');
    };
  }, []);
  const th = lang === 'th';
  const navItems = [
    { path: '/', label: th ? 'ภาพรวมโรงงาน' : 'Plant overview', short: th ? 'ภาพรวม' : 'Overview' },
    { path: '/monitor', label: th ? 'ติดตามเครื่องจักร' : 'Machine monitor', short: th ? 'เครื่องจักร' : 'Machines' },
    { path: '/analytics', label: th ? 'วิเคราะห์ OEE' : 'OEE analytics', short: 'OEE' },
    { path: '/operations', label: th ? 'จัดการข้อมูล' : 'Data operations', short: th ? 'จัดการข้อมูล' : 'Operations' },
  ];

  const toggleSound = () => {
    audioAlert.setSoundEnabled(!soundOn);
    setSoundOn(!soundOn);
    if (!soundOn) audioAlert.playAlarm('success');
  };

  return (
    <div className="workspace-chrome" ref={chromeRef}>
      <header className="workspace-masthead">
        <div className="masthead-inner">
          <Link to="/" className="plant-brand" aria-label="MfgPulse home">
            <strong>Mfg<span>Pulse</span></strong>
          </Link>
          <nav className="plant-navigation" aria-label={th ? 'เมนูหลัก' : 'Main navigation'}>
            {navItems.map(({ path, label, short }) => (
              <NavLink key={path} to={path} end={path === '/'} aria-label={label} className={({ isActive }) => `plant-nav-item ${isActive ? 'is-active' : ''}`}>
                <span className="nav-label">{label}</span><span className="nav-short">{short}</span>
              </NavLink>
            ))}
          </nav>
          <div className="masthead-tools">
            <Link to="/#start-guide" className="guide-shortcut" title={th ? 'วิธีเริ่มต้นใช้งาน' : 'Getting started'} aria-label={th ? 'วิธีเริ่มต้นใช้งาน' : 'Getting started'}>{th ? 'คู่มือ' : 'Guide'}</Link>
            <div className="language-switch" role="group" aria-label={th ? 'เลือกภาษา' : 'Select language'}>
              {(['th', 'en'] as const).map(value => <button key={value} onClick={() => setLang(value)} aria-pressed={lang === value} className={lang === value ? 'selected' : ''}>{value.toUpperCase()}</button>)}
            </div>
          </div>
        </div>
      </header>
      <div className="plant-topbar">
        <StreamActivity connection={connection} receiving={receiving} lastDelivery={lastDelivery} onOpenFeed={onOpenFeed} />
        <div className="topbar-controls">
          <label className="line-select"><span>{th ? 'สายการผลิต' : 'Production line'}</span><select value={selectedLine} onChange={e => onSelectLine(e.target.value)}><option value="ALL">{th ? 'ทั้งหมด' : 'All lines'}</option><option value="LINE_01">LINE_01</option><option value="LINE_02">LINE_02</option></select></label>
          <button className="utility-button" onClick={toggleSound} title={soundOn ? t.nav.muteSound : t.nav.enableSound} aria-pressed={soundOn}>{soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}<span>{soundOn ? (th ? 'เสียง: เปิด' : 'Sound: on') : (th ? 'เสียง: ปิด' : 'Sound: off')}</span></button>
          <button className="utility-button" onClick={onRefreshAll} title={t.nav.refreshAll}><RefreshCw size={17} /><span>{th ? 'อัปเดตข้อมูล' : 'Refresh data'}</span></button>
        </div>
      </div>
    </div>
  );
};
