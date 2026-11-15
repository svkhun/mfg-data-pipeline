import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Factory, Volume2, VolumeX, RefreshCw, ArrowUpRight, LayoutDashboard, Activity, BarChart3, Workflow, BookOpen, Radio } from 'lucide-react';
import { audioAlert } from '../utils/audioAlert';
import { useLanguage } from '../context/LanguageContext';

export type PageTab = 'home' | 'monitor' | 'analytics' | 'operations';

interface NavbarProps {
  wsConnected: boolean;
  selectedLine: string;
  onSelectLine: (line: string) => void;
  onRefreshAll: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ wsConnected, selectedLine, onSelectLine, onRefreshAll }) => {
  const { lang, setLang, t } = useLanguage();
  const { pathname } = useLocation();
  const [soundOn, setSoundOn] = useState(false);
  const th = lang === 'th';
  const navItems = [
    { path: '/', label: th ? 'ภาพรวมโรงงาน' : 'Plant overview', icon: LayoutDashboard, code: '01' },
    { path: '/monitor', label: th ? 'ติดตามเครื่องจักร' : 'Machine monitor', icon: Activity, code: '02' },
    { path: '/analytics', label: th ? 'วิเคราะห์ OEE' : 'OEE analytics', icon: BarChart3, code: '03' },
    { path: '/operations', label: th ? 'จัดการข้อมูล' : 'Data operations', icon: Workflow, code: '04' },
  ];

  const toggleSound = () => {
    audioAlert.setSoundEnabled(!soundOn);
    setSoundOn(!soundOn);
    if (!soundOn) audioAlert.playAlarm('success');
  };

  return (
    <>
      <aside className="plant-sidebar">
        <Link to="/" className="plant-brand" aria-label="MfgPulse home">
          <span className="brand-mark"><Factory size={23} /></span>
          <span><strong>MfgPulse</strong><small>{th ? 'ระบบติดตามการผลิต' : 'Production monitoring'}</small></span>
        </Link>
        <div className="sidebar-section-label">{th ? 'เมนูการใช้งาน' : 'Main menu'}</div>
        <nav className="plant-navigation" aria-label={th ? 'เมนูหลัก' : 'Main navigation'}>
          {navItems.map(({ path, label, icon: Icon, code }) => (
            <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `plant-nav-item ${isActive ? 'is-active' : ''}`}>
              <Icon size={18} /><span>{label}</span><small>{code}</small>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-demo-note">
            <p>{th ? 'ข้อมูลจำลองสำหรับสาธิต' : 'Simulated demonstration data'}</p>
            <span>2 {th ? 'สายการผลิต' : 'lines'} / 6 {th ? 'เครื่องจักร' : 'machines'}</span>
          </div>
          <Link to="/#start-guide" className="sidebar-help"><BookOpen size={16} />{th ? 'วิธีเริ่มต้นใช้งาน' : 'Getting started'}<ArrowUpRight size={14} /></Link>
          <div className="flex items-center justify-between pt-4 border-t border-slate-300">
            <span className="text-sm text-slate-600">{th ? 'ภาษา' : 'Language'}</span>
            <div className="language-switch" role="group" aria-label={th ? 'เลือกภาษา' : 'Select language'}>
              {(['th', 'en'] as const).map(value => <button key={value} onClick={() => setLang(value)} aria-pressed={lang === value} className={lang === value ? 'selected' : ''}>{value.toUpperCase()}</button>)}
            </div>
          </div>
        </div>
      </aside>
      <header className="plant-topbar">
        <div className="topbar-location">{navItems.find(item => item.path === pathname)?.label || navItems[0].label}</div>
        <div className="topbar-controls">
          <label className="line-select"><span>{th ? 'สายการผลิต' : 'Production line'}</span><select value={selectedLine} onChange={e => onSelectLine(e.target.value)}><option value="ALL">{th ? 'ทั้งหมด' : 'All lines'}</option><option value="LINE_01">LINE_01</option><option value="LINE_02">LINE_02</option></select></label>
          <div className={`stream-status ${wsConnected ? 'connected' : ''}`} title={th ? 'สถานะ WebSocket ไม่ใช่สถานะ simulator' : 'WebSocket connection, not simulator status'}><Radio size={14} /><span>{wsConnected ? (th ? 'เชื่อมต่อสตรีมแล้ว' : 'Stream connected') : (th ? 'สตรีมยังไม่เชื่อมต่อ' : 'Stream disconnected')}</span></div>
          <button className="utility-button" onClick={toggleSound} title={soundOn ? t.nav.muteSound : t.nav.enableSound} aria-pressed={soundOn}>{soundOn ? <Volume2 size={17} /> : <VolumeX size={17} />}<span>{soundOn ? (th ? 'เสียง: เปิด' : 'Sound: on') : (th ? 'เสียง: ปิด' : 'Sound: off')}</span></button>
          <button className="utility-button" onClick={onRefreshAll} title={t.nav.refreshAll}><RefreshCw size={17} /><span>{th ? 'อัปเดตข้อมูล' : 'Refresh data'}</span></button>
        </div>
      </header>
    </>
  );
};
