import React from 'react';
import { 
  Gauge, 
  Layers, 
  AlertOctagon, 
  Clock, 
  CheckCircle2, 
  TrendingUp,
  Radio
} from 'lucide-react';
import { KPISummary } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface KpiOverviewProps {
  kpi: KPISummary | null;
}

export const KpiOverview: React.FC<KpiOverviewProps> = ({ kpi }) => {
  const { t, lang } = useLanguage();
  if (!kpi) return null;

  const rawScope = kpi.scope && kpi.scope !== 'ALL LINES' ? kpi.scope : 'ALL LINES';
  const scopeLabel = rawScope === 'ALL LINES' && lang === 'th' ? 'ทุกสาย (ALL)' : rawScope;
  const isFiltered = rawScope !== 'ALL LINES';

  const formatSec = (sec: number) => {
    if (sec >= 3600) {
      return `${(sec / 3600).toFixed(1)} ${lang === 'th' ? 'ชม.' : 'hrs'}`;
    } else if (sec >= 60) {
      return `${(sec / 60).toFixed(1)} ${lang === 'th' ? 'นาที' : 'mins'}`;
    }
    return `${sec.toFixed(0)}s`;
  };

  const oeeColor =
    kpi.plant_oee_pct >= 85
      ? 'text-emerald-400'
      : kpi.plant_oee_pct >= 60
      ? 'text-amber-400'
      : 'text-red-400';

  const oeeBadgeBg =
    kpi.plant_oee_pct >= 85
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : kpi.plant_oee_pct >= 60
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
      : 'bg-red-500/15 text-red-300 border-red-500/30';

  return (
    <div className="glass-panel rounded-2xl p-3 sm:p-4 border border-white/[0.08] shadow-lg">
      {/* 5-Column High-Density Industrial Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-0 lg:divide-x lg:divide-white/[0.08]">
        {/* 1. OEE Index */}
        <div className="flex flex-col justify-between px-2 sm:px-3 lg:px-4">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span className="uppercase tracking-wider font-semibold text-[11px] truncate">
              {isFiltered ? `${rawScope} OEE` : t.monitor.kpiOeeTitle}
            </span>
            <Gauge className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
          </div>
          <div className="my-1 flex items-baseline gap-2">
            <span className={`text-2xl sm:text-3xl font-extrabold font-mono tracking-tight ${oeeColor}`}>
              {kpi.plant_oee_pct.toFixed(1)}%
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${oeeBadgeBg}`}>
              {kpi.plant_oee_pct >= 85 ? 'World Class' : kpi.plant_oee_pct >= 60 ? 'Typical' : 'Low'}
            </span>
          </div>
          <div className="w-full bg-white/10 rounded-full h-1 overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-500 ${
                kpi.plant_oee_pct >= 85 ? 'bg-emerald-400' : kpi.plant_oee_pct >= 60 ? 'bg-amber-400' : 'bg-red-400'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, kpi.plant_oee_pct))}%` }}
            />
          </div>
        </div>

        {/* 2. Total Output */}
        <div className="flex flex-col justify-between px-2 sm:px-3 lg:px-4">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span className="uppercase tracking-wider font-semibold text-[11px] truncate">
              {isFiltered ? `${rawScope} Output` : t.monitor.kpiOutputTitle}
            </span>
            <Layers className="w-3.5 h-3.5 text-sky-400 flex-shrink-0" />
          </div>
          <div className="my-1 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-white">
              {kpi.total_produced.toLocaleString()}
            </span>
            <span className="text-[11px] font-mono text-emerald-400 font-semibold flex items-center gap-0.5">
              <CheckCircle2 className="w-3 h-3" />
              {kpi.total_good.toLocaleString()}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 font-mono truncate">
            {t.monitor.kpiUnitsProduced}
          </p>
        </div>

        {/* 3. Scrap Rate */}
        <div className="flex flex-col justify-between px-2 sm:px-3 lg:px-4">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span className="uppercase tracking-wider font-semibold text-[11px] truncate">
              {isFiltered ? `${rawScope} Scrap` : t.monitor.kpiScrapTitle}
            </span>
            <TrendingUp className={`w-3.5 h-3.5 ${kpi.defect_rate_pct > 2 ? 'text-red-400' : 'text-slate-500'} flex-shrink-0`} />
          </div>
          <div className="my-1 flex items-baseline gap-2">
            <span className={`text-2xl sm:text-3xl font-extrabold font-mono tracking-tight ${
              kpi.defect_rate_pct > 2 ? 'text-red-400' : 'text-amber-400'
            }`}>
              {kpi.defect_rate_pct.toFixed(2)}%
            </span>
            <span className="text-[11px] font-mono text-red-300 font-semibold">
              {kpi.total_defects} {lang === 'th' ? 'ชิ้น' : 'scrap'}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 font-mono truncate">
            {t.monitor.kpiThresholdScrap}
          </p>
        </div>

        {/* 4. Lost Downtime */}
        <div className="flex flex-col justify-between px-2 sm:px-3 lg:px-4">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span className="uppercase tracking-wider font-semibold text-[11px] truncate">
              {isFiltered ? `${rawScope} Downtime` : t.monitor.kpiLostTimeTitle}
            </span>
            <Clock className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
          </div>
          <div className="my-1 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-amber-300">
              {formatSec(kpi.unplanned_downtime_sec)}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 font-mono truncate">
            {t.monitor.kpiStoppageDuration}
          </p>
        </div>

        {/* 5. Fleet Health */}
        <div className="flex flex-col justify-between px-2 sm:px-3 lg:px-4">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <div className="flex items-center gap-1.5 truncate">
              <span className="uppercase tracking-wider font-semibold text-[11px] truncate">
                {t.monitor.kpiHealthTitle}
              </span>
              <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-white/[0.06] text-slate-400 font-mono">
                {scopeLabel}
              </span>
            </div>
            <AlertOctagon className={`w-3.5 h-3.5 ${kpi.breakdown_machines_count > 0 ? 'text-red-400 animate-bounce' : 'text-emerald-400'} flex-shrink-0`} />
          </div>
          <div className="my-1 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold font-mono tracking-tight text-white">
              {kpi.active_machines_count - kpi.breakdown_machines_count} / {kpi.active_machines_count}
            </span>
            <span className="text-[11px] font-mono text-emerald-400 font-semibold flex items-center gap-1">
              <Radio className="w-2.5 h-2.5 animate-pulse" />
              {t.monitor.kpiActiveLabel}
            </span>
          </div>
          <div className="text-[10px] font-mono truncate">
            {kpi.breakdown_machines_count > 0 ? (
              <span className="text-red-400 font-semibold animate-pulse">
                {t.monitor.kpiDownCount(kpi.breakdown_machines_count)}
              </span>
            ) : (
              <span className="text-emerald-400 font-medium">
                {t.monitor.kpiAllOperating}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
