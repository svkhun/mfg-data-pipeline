import React from 'react';
import { 
  CheckCircle, 
  AlertOctagon, 
  Wrench, 
  PauseCircle, 
  ArrowUpRight, 
  ArrowDownRight,
  Gauge,
  Zap,
  Clock,
  Hash
} from 'lucide-react';
import { MachineHealth } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface MachineHealthCardsProps {
  machines: MachineHealth[];
  selectedMachineFilter: string | null;
  onSelectMachine: (machineId: string | null) => void;
  activeUpdateKeys: Set<string>;
  hoveredMachine: string | null;
  onHoverMachine: (machineKey: string | null) => void;
}

const MACHINE_ACCENTS: Record<string, { tag: string; color: string; border: string }> = {
  CNC_A: { tag: 'text-sky-300 bg-sky-500/10 border-sky-500/30', color: 'text-sky-400', border: 'border-sky-500/30' },
  CNC_B: { tag: 'text-pink-300 bg-pink-500/10 border-pink-500/30', color: 'text-pink-400', border: 'border-pink-500/30' },
  ROBOT_ARM: { tag: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', color: 'text-emerald-400', border: 'border-emerald-500/30' },
};

export const MachineHealthCards: React.FC<MachineHealthCardsProps> = ({
  machines,
  selectedMachineFilter,
  onSelectMachine,
  activeUpdateKeys,
  hoveredMachine,
  onHoverMachine,
}) => {
  const { t, lang } = useLanguage();

  const getLocalizedStatusName = (statusCode: number, fallbackName: string) => {
    switch (statusCode) {
      case 1: return t.common.statusNormal;
      case 2: return t.common.statusMaintenance;
      case 3: return t.common.statusJam;
      case 4: return t.common.statusFault;
      case 5: return t.common.statusNoMaterial;
      default: return fallbackName;
    }
  };

  const getLocalizedCategory = (category: string) => {
    switch (category) {
      case 'Production': return t.common.catProduction;
      case 'Unplanned Downtime': return t.common.catUnplannedDowntime;
      case 'Planned Maintenance': return t.common.catPlannedMaintenance;
      case 'Idle': return t.common.catIdle;
      default: return category;
    }
  };

  const getStatusStyles = (category: string, defectCount: number) => {
    if (category === 'Unplanned Downtime') {
      return {
        cardBorder: 'border-red-500/50 bg-red-950/25 shadow-[0_0_20px_rgba(239,68,68,0.2)]',
        beacon: 'bg-red-500 shadow-[0_0_12px_#ef4444] animate-ping',
        badge: 'bg-red-500/20 text-red-300 border border-red-500/40 font-bold',
        textTitle: 'text-red-400',
        icon: AlertOctagon,
      };
    }
    if (category === 'Planned Maintenance') {
      return {
        cardBorder: 'border-amber-500/40 bg-amber-950/20 shadow-[0_0_15px_rgba(245,158,11,0.15)]',
        beacon: 'bg-amber-400 shadow-[0_0_8px_#f59e0b]',
        badge: 'bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold',
        textTitle: 'text-amber-300',
        icon: Wrench,
      };
    }
    if (category === 'Idle') {
      return {
        cardBorder: 'border-slate-700 bg-slate-900/40',
        beacon: 'bg-slate-400',
        badge: 'bg-slate-800 text-slate-300 border border-slate-700 font-bold',
        textTitle: 'text-slate-300',
        icon: PauseCircle,
      };
    }
    if (defectCount > 0) {
      return {
        cardBorder: 'border-amber-500/40 bg-amber-950/20',
        beacon: 'bg-amber-400 animate-ping',
        badge: 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold',
        textTitle: 'text-amber-300',
        icon: AlertOctagon,
      };
    }
    // Normal Production
    return {
      cardBorder: 'border-white/[0.08] bg-[#0c121e]/80 hover:border-emerald-500/40 shadow-sm',
      beacon: 'bg-emerald-400 shadow-[0_0_10px_#10b981]',
      badge: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
      textTitle: 'text-white',
      icon: CheckCircle,
    };
  };

  const getHistoryDotColor = (category: string, defectCount: number) => {
    if (category === 'Unplanned Downtime') return 'bg-red-500 shadow-[0_0_6px_#ef4444]';
    if (category === 'Planned Maintenance') return 'bg-amber-400';
    if (category === 'Idle') return 'bg-slate-500';
    if (defectCount > 0) return 'bg-amber-400';
    return 'bg-emerald-400 shadow-[0_0_6px_#10b981]';
  };

  const formatRelativeTime = (ts: string) => {
    try {
      const eventTime = new Date(ts).getTime();
      const now = Date.now();
      const diffSec = Math.max(0, Math.floor((now - eventTime) / 1000));
      if (diffSec < 5) return t.common.justNow;
      if (diffSec < 60) return `${diffSec} ${t.common.secondsAgo}`;
      return `${Math.floor(diffSec / 60)} ${t.common.minutesAgo}`;
    } catch {
      return '';
    }
  };

  // Group machines by Line
  const lineGroups = React.useMemo(() => {
    const groups: Record<string, MachineHealth[]> = {};
    machines.forEach((m) => {
      if (!groups[m.line_id]) groups[m.line_id] = [];
      groups[m.line_id].push(m);
    });
    return groups;
  }, [machines]);

  const getLineSubtitle = (lineId: string) => {
    if (lineId === 'LINE_01') {
      return lang === 'th' ? 'สายการผลิต 1 • เครื่องกัด & แขนกลประกอบ' : 'Line 1 • Machining & Assembly';
    }
    if (lineId === 'LINE_02') {
      return lang === 'th' ? 'สายการผลิต 2 • เครื่องกลึง & ตรวจสอบคุณภาพ' : 'Line 2 • Lathe & Robotic Inspection';
    }
    return '';
  };

  const renderMachineCard = (m: MachineHealth) => {
    const machineKey = `${m.line_id}_${m.machine_id}`;
    const isSelected = selectedMachineFilter === machineKey;
    const isHovered = hoveredMachine === machineKey;
    const isJustUpdated = activeUpdateKeys.has(machineKey);
    const styles = getStatusStyles(m.category, m.defect_units);
    const isDefect = m.defect_units > 0;
    const StatusIcon = styles.icon;
    const localizedStatusName = getLocalizedStatusName(m.status_code, m.status_name);

    const accent = MACHINE_ACCENTS[m.machine_id] || {
      tag: 'text-slate-300 bg-white/5 border-white/10',
      color: 'text-slate-300',
      border: 'border-white/10'
    };

    const targetSec = m.target_cycle_time_sec || 10.0;
    const cycleRatio = m.cycle_time_sec / targetSec;
    const cycleColor =
      cycleRatio > 1.3
        ? 'text-red-400 font-bold'
        : cycleRatio > 1.05
        ? 'text-amber-400 font-semibold'
        : 'text-emerald-400 font-semibold';

    const cycleProgressPct = Math.min(100, Math.max(15, (m.cycle_time_sec / (targetSec * 1.5)) * 100));

    return (
      <div
        key={machineKey}
        onClick={() => onSelectMachine(isSelected ? null : machineKey)}
        onMouseEnter={() => onHoverMachine(machineKey)}
        onMouseLeave={() => onHoverMachine(null)}
        className={`relative rounded-2xl border p-4 flex flex-col justify-between min-h-[195px] cursor-pointer transition-all duration-200 backdrop-blur-xl ${
          styles.cardBorder
        } ${
          isJustUpdated 
            ? 'ring-2 ring-emerald-400 bg-emerald-950/40 scale-[1.02] shadow-[0_0_25px_rgba(16,185,129,0.3)] z-10' 
            : ''
        } ${
          isHovered 
            ? 'ring-1 ring-sky-400 bg-white/[0.08] shadow-xl z-10' 
            : ''
        } ${
          isSelected 
            ? 'ring-2 ring-emerald-500 bg-white/[0.08] shadow-md' 
            : ''
        }`}
      >
        {/* Active update lightning indicator */}
        {isJustUpdated && (
          <div className="absolute -top-2.5 left-1/2 transform -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-mono font-extrabold flex items-center gap-1 shadow-lg animate-bounce z-20 whitespace-nowrap">
            <Zap className="w-3 h-3 fill-current" />
            <span>{t.monitor.ingestedNotice(m.event_id)}</span>
          </div>
        )}

        {/* Card Top: Machine Tag, Beacon, Event ID */}
        <div>
          <div className="flex items-center justify-between text-xs font-mono">
            <div className="flex items-center space-x-1.5">
              <span className={`px-2 py-0.5 rounded-md border text-xs font-mono font-bold ${accent.tag}`}>
                {m.machine_id}
              </span>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-medium ${styles.badge}`}>
                {getLocalizedCategory(m.category)}
              </span>
              <span className={`w-2 h-2 rounded-full ${styles.beacon}`} />
            </div>
            <div className="flex items-center space-x-2 text-[11px] font-mono text-slate-400">
              <span className="flex items-center gap-1">
                <Hash className="w-3 h-3 text-slate-600" />
                #{m.event_id}
              </span>
              <span className="text-[10px] text-slate-500 flex items-center gap-0.5">
                <Clock className="w-2.5 h-2.5 text-slate-600" />
                {formatRelativeTime(m.timestamp)}
              </span>
            </div>
          </div>

          {/* Status Name Pill & Category */}
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 truncate">
              <StatusIcon className={`w-4 h-4 flex-shrink-0 ${styles.textTitle}`} />
              <span className={`text-sm font-bold truncate ${styles.textTitle}`} title={localizedStatusName}>
                {localizedStatusName}
              </span>
            </div>
            {isDefect ? (
              <span className="inline-flex items-center gap-0.5 text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-red-500/20 text-red-300 border border-red-500/40 flex-shrink-0">
                <ArrowDownRight className="w-3.5 h-3.5" />
                -{m.defect_units} {lang === 'th' ? 'เสีย' : 'Scrap'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex-shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5" />
                +{m.good_units} {lang === 'th' ? 'ดี' : 'Good'}
              </span>
            )}
          </div>
        </div>

        {/* Card Middle: Cycle Time Bar vs Target */}
        <div className="mt-3 pt-2 border-t border-white/[0.06] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="flex items-center gap-1 text-slate-400">
              <Gauge className="w-3.5 h-3.5 text-slate-500" />
              <span>{t.monitor.cycleLabel}</span>
              <strong className={cycleColor}>{m.cycle_time_sec.toFixed(1)}s</strong>
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              {t.monitor.targetLabel} {targetSec.toFixed(1)}s
            </span>
          </div>
          <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-300 ${
                cycleRatio > 1.3 ? 'bg-red-400' : cycleRatio > 1.05 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${cycleProgressPct}%` }}
            />
          </div>
        </div>

        {/* Card Bottom: Recent 5 Cycles Sparkline */}
        <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex items-center justify-between">
          <span className="text-[10px] font-mono text-slate-500">
            {t.monitor.recent5Cycles}
          </span>
          <div className="flex items-center gap-1.5 bg-black/40 px-2 py-1 rounded-lg border border-white/[0.06]">
            {m.recent_history && m.recent_history.length > 0 ? (
              [...m.recent_history].reverse().map((h, i) => (
                <div
                  key={h.event_id || i}
                  title={`#${h.event_id}: ${getLocalizedStatusName(h.status_code, h.status_name)} (${h.cycle_time_sec}s)`}
                  className="flex flex-col items-center group relative cursor-help"
                >
                  <div className={`w-2 h-2 rounded-full transition-transform group-hover:scale-125 ${getHistoryDotColor(h.category, h.defect_units)}`} />
                </div>
              ))
            ) : (
              <span className="text-[9px] font-mono text-slate-600">Awaiting</span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const lineKeys = Object.keys(lineGroups).sort();

  return (
    <div className="space-y-4">
      {/* Fleet Overview Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
        <div className="flex items-center space-x-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <h2 className="text-base lg:text-lg font-bold tracking-tight text-white flex items-center gap-2">
            {t.monitor.machineHealthTitle}
          </h2>
          <span className="text-xs text-slate-500 font-mono">
            {t.monitor.machineHealthUnits(machines.length)}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono">
          <span className="text-slate-500 hidden sm:inline">
            {t.monitor.machineFilterTip}
          </span>
          {selectedMachineFilter && (
            <button
              onClick={() => onSelectMachine(null)}
              className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 flex items-center gap-1.5 font-bold transition-all cursor-pointer"
            >
              <span>{t.monitor.filteredChip(selectedMachineFilter)}</span> ✕
            </button>
          )}
        </div>
      </div>

      {/* Production Lines (Grouped or Flat) */}
      <div className="space-y-4">
        {lineKeys.map((lineId) => {
          const lineMachines = lineGroups[lineId];
          const hasBreakdown = lineMachines.some(m => m.category === 'Unplanned Downtime');
          const isLine01 = lineId === 'LINE_01';

          return (
            <div key={lineId} className="space-y-2.5">
              {/* Line Section Title Bar */}
              <div className="flex items-center justify-between px-2 py-1 rounded-xl bg-white/[0.02] border border-white/[0.04]">
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-mono font-bold ${
                    isLine01 
                      ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30' 
                      : 'bg-teal-500/15 text-teal-400 border border-teal-500/30'
                  }`}>
                    {lineId}
                  </span>
                  <span className="text-xs text-slate-300 font-medium">
                    {getLineSubtitle(lineId)}
                  </span>
                </div>
                <div className="flex items-center space-x-2 text-[11px] font-mono">
                  {hasBreakdown ? (
                    <span className="text-red-400 font-semibold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                      {lang === 'th' ? 'มีเหตุขัดข้อง' : 'Incident Active'}
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-medium flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      {lang === 'th' ? 'ปกติ 3/3 เครื่อง' : '3/3 Operating'}
                    </span>
                  )}
                </div>
              </div>

              {/* 3 Machines for this Line */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {lineMachines.map(renderMachineCard)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
