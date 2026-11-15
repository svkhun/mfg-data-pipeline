import React from 'react';
import {
  CheckCircle,
  AlertOctagon,
  Wrench,
  PauseCircle,
  ArrowUpRight,
  ArrowDownRight,
  Gauge,
  Clock,
  Hash,
  Cpu,
  Activity,
  AlertTriangle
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
  columns?: 2 | 3;
}

const MACHINE_ACCENTS: Record<string, { tag: string; color: string; border: string }> = {
  CNC_A: { tag: 'text-blue-800 bg-[#e2e8f0] border-slate-300 shadow-xs', color: 'text-blue-800', border: 'border-slate-300' },
  CNC_B: { tag: 'text-blue-800 bg-[#e2e8f0] border-slate-300 shadow-xs', color: 'text-blue-800', border: 'border-slate-300' },
  ROBOT_ARM: { tag: 'text-blue-800 bg-[#e2e8f0] border-slate-300 shadow-xs', color: 'text-blue-800', border: 'border-slate-300' },
};

export const ROOT_CAUSE_TRANSLATIONS: Record<string, { th: string; en: string }> = {
  vibration_rms: { th: 'ความสั่นสะเทือน (Vibration RMS)', en: 'Bearing Vibration Spike (RMS)' },
  vibration_kurtosis: { th: 'แรงกระแทกแหลมคม (Kurtosis)', en: 'Bearing Impact Spike (Kurtosis)' },
  bearing_temp_c: { th: 'อุณหภูมิแบริ่ง (Bearing Temp)', en: 'Bearing Overheating (Temp)' },
  press_force_kn: { th: 'แรงกดปั๊มขึ้นรูป (Press Force)', en: 'Press Force Drift (kN)' },
  motor_current_amp: { th: 'กระแสไฟฟ้ามอเตอร์ (Motor Current)', en: 'Motor Current Load Surge' },
  hydraulic_pressure_bar: { th: 'แรงดันไฮดรอลิก (Hydraulic Pressure)', en: 'Hydraulic Pressure Fluctuation' },
  cycle_time_sec: { th: 'ระยะเวลาผลิตต่อรอบ (Cycle Time)', en: 'Cycle Time Latency' },
  vibration_rms_roll_mean_5: { th: 'ค่าเฉลี่ยแรงสั่นสะสม 5 รอบ', en: '5-Cycle Rolling Vibration Drift' },
  vibration_rms_roll_std_5: { th: 'ความแปรปรวนของแรงสั่น', en: 'Vibration Instability (Std Dev)' },
  bearing_temp_c_roll_mean_5: { th: 'แนวโน้มความร้อนสะสม', en: 'Heat Accumulation Trend' },
  motor_current_amp_roll_mean_5: { th: 'แนวโน้มโหลดมอเตอร์สะสม', en: 'Motor Load Accumulation' },
  vibration_delta_1: { th: 'อัตราเร่งแรงสั่นเทียบรอบก่อน', en: 'Sudden Vibration Acceleration' },
  temp_delta_1: { th: 'อัตราความร้อนเพิ่มขึ้นเทียบรอบก่อน', en: 'Sudden Heat Spike' },
  motor_current_delta_1: { th: 'กระแสโหลดพุ่งสูงเทียบรอบก่อน', en: 'Sudden Motor Load Surge' },
  crest_factor_est: { th: 'ดัชนี Crest Factor (แรงกระแทกยอดคลื่น)', en: 'Crest Factor Spike (Peak)' },
  energy_proxy: { th: 'กำลังงานขับเคลื่อนรวม', en: 'Total Driving Energy Surge' },
};

export const formatRootCause = (cause: string | undefined, lang: 'th' | 'en'): string => {
  if (!cause || cause === 'None') return '';
  if (ROOT_CAUSE_TRANSLATIONS[cause]) {
    return ROOT_CAUSE_TRANSLATIONS[cause][lang];
  }
  for (const entry of Object.values(ROOT_CAUSE_TRANSLATIONS)) {
    if (entry.th === cause) {
      return entry[lang];
    }
  }
  if (lang === 'en') {
    if (cause.includes('สั่นสะเทือน') || cause.includes('Vibration')) return 'Bearing Vibration Anomaly';
    if (cause.includes('อุณหภูมิ') || cause.includes('ความร้อน') || cause.includes('Temp')) return 'Bearing Overheating';
    if (cause.includes('แรงกด') || cause.includes('Press Force')) return 'Press Force Anomaly';
    if (cause.includes('กระแส') || cause.includes('Current')) return 'Motor Current Load Surge';
    if (cause.includes('ไฮดรอลิก') || cause.includes('Hydraulic')) return 'Hydraulic Pressure Anomaly';
    if (cause.includes('ระยะเวลา') || cause.includes('Cycle Time')) return 'Cycle Time Latency';
    if (cause.includes('กระแทก') || cause.includes('Kurtosis')) return 'Impact Shock Spike (Kurtosis)';
  }
  return cause;
};

export const MachineHealthCards: React.FC<MachineHealthCardsProps> = ({
  machines,
  selectedMachineFilter,
  onSelectMachine,
  activeUpdateKeys,
  onHoverMachine,
  columns = 3,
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
        cardBorder: 'border-red-300/90 bg-[#faf2f2] hover:border-red-400',
        beacon: 'bg-red-500 shadow-none ',
        badge: 'bg-red-100 text-red-800 border border-red-300 font-semibold shadow-xs',
        textTitle: 'text-red-700',
        icon: AlertOctagon,
      };
    }
    if (category === 'Planned Maintenance') {
      return {
        cardBorder: 'border-amber-300/90 bg-[#fbf7ee] hover:border-amber-400',
        beacon: 'bg-amber-600',
        badge: 'bg-amber-100 text-amber-800 border border-amber-300 font-medium shadow-xs',
        textTitle: 'text-blue-700',
        icon: Wrench,
      };
    }
    if (category === 'Idle') {
      return {
        cardBorder: 'border-slate-300 bg-[#edf1f5] hover:border-slate-400',
        beacon: 'bg-slate-400',
        badge: 'bg-slate-200/80 text-slate-700 border border-slate-300 font-semibold shadow-xs',
        textTitle: 'text-slate-600',
        icon: PauseCircle,
      };
    }
    if (defectCount > 0) {
      return {
        cardBorder: 'border-amber-300/90 bg-[#fbf7ee] hover:border-amber-400',
        beacon: 'bg-amber-600',
        badge: 'bg-amber-100 text-amber-800 border border-amber-300 font-medium shadow-xs',
        textTitle: 'text-blue-700',
        icon: AlertOctagon,
      };
    }
    // Normal Production
    return {
      cardBorder: 'border-slate-300/90 bg-[#f4f6f9] hover:border-slate-400',
      beacon: 'bg-emerald-600',
      badge: 'bg-emerald-100/80 text-emerald-800 border border-emerald-300 font-medium shadow-xs',
      textTitle: 'text-slate-900',
      icon: CheckCircle,
    };
  };

  const getHistoryDotColor = (category: string, defectCount: number) => {
    if (category === 'Unplanned Downtime') return 'bg-red-500 shadow-none';
    if (category === 'Planned Maintenance') return 'bg-amber-600';
    if (category === 'Idle') return 'bg-slate-500';
    if (defectCount > 0) return 'bg-amber-600';
    return 'bg-emerald-600';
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
      return lang === 'th' ? 'สายการผลิต 1 • เครื่องกัด & แขนกลประกอบ' : 'Line 1 • Machining & High-Speed Milling';
    }
    if (lineId === 'LINE_02') {
      return lang === 'th' ? 'สายการผลิต 2 • เครื่องกลึง & ตรวจสอบคุณภาพ' : 'Line 2 • Lathe & Robotic Inspection';
    }
    return '';
  };

  const renderMachineCard = (m: MachineHealth) => {
    const machineKey = `${m.line_id}_${m.machine_id}`;
    const isSelected = selectedMachineFilter === machineKey;
    const isJustUpdated = activeUpdateKeys.has(machineKey);
    const styles = getStatusStyles(m.category, m.defect_units);
    const isDefect = m.defect_units > 0;
    const localizedStatusName = getLocalizedStatusName(m.status_code, m.status_name);

    const accent = MACHINE_ACCENTS[m.machine_id] || {
      tag: 'text-slate-600 bg-slate-50 border-slate-200',
      color: 'text-slate-600',
      border: 'border-slate-200'
    };

    const targetSec = m.target_cycle_time_sec || 10.0;
    const cycleRatio = m.cycle_time_sec / targetSec;
    const cycleColor =
      cycleRatio > 1.3
        ? 'text-red-700 font-semibold'
        : cycleRatio > 1.05
        ? 'text-amber-800 font-semibold'
        : 'text-slate-900 font-semibold';

    const cycleProgressPct = Math.min(100, Math.max(10, (m.cycle_time_sec / (targetSec * 1.5)) * 100));

    return (
      <div
        key={machineKey}
        onMouseEnter={() => onHoverMachine(machineKey)}
        onMouseLeave={() => onHoverMachine(null)}
        className={`machine-card relative rounded-lg border p-4 sm:p-5 flex flex-col justify-between min-h-[220px] transition-all ${
          styles.cardBorder
        } ${
          isSelected
            ? 'machine-card-selected'
            : ''
        }`}
      >
        {/* Card Header: Machine Identity & High-Fidelity Status Pill */}
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center space-x-2.5">
              <div className={`w-8 h-8 rounded-lg border flex items-center justify-center flex-shrink-0 ${accent.tag}`}>
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-semibold text-slate-900 text-base tracking-tight font-sans">
                    {m.machine_id}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-sm font-sans font-semibold bg-[#e2e8f0] text-slate-700 border border-slate-300">
                    {m.line_id}
                  </span>
                </div>
                <p className="text-sm text-slate-600 font-sans mt-0.5">
                  {getLocalizedCategory(m.category)}
                </p>
              </div>
            </div>

            {/* Status Pill with Beacon - No Truncation */}
            <div className={`px-2.5 py-1 rounded-full text-sm font-semibold flex items-center gap-1.5 flex-shrink-0 ${styles.badge}`}>
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${styles.beacon}`} />
              <span className="whitespace-nowrap">{localizedStatusName}</span>
            </div>
          </div>

          {/* Metadata Row: Event ID & Timestamp in clean text */}
          <div className="mt-2.5 flex items-center justify-between text-sm font-sans text-slate-500">
            <span className="flex items-center gap-1">
              <Hash className="w-3 h-3 text-slate-600" />
              <span>#{m.event_id}</span>
              {isJustUpdated && <span className="text-slate-500">· {lang === 'th' ? 'อัปเดตล่าสุด' : 'Updated'}</span>}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-600" />
              <span>{formatRelativeTime(m.timestamp)}</span>
            </span>
          </div>
        </div>

        {/* Output Yield & Cycle Speed Metric Strip */}
        <div className="my-3 py-3 border-y border-slate-300/80 grid grid-cols-2 gap-2">
          {/* Output Counter */}
          <div className="flex flex-col justify-center">
            <span className="text-sm font-sans font-medium tracking-normal text-slate-600">
              {lang === 'th' ? 'ผลผลิตต่อรอบ' : 'Output per cycle'}
            </span>
            <div className="flex items-center gap-1 mt-0.5">
              {isDefect ? (
                <span className="text-sm font-semibold font-sans text-red-700 flex items-center gap-0.5">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  +{m.good_units} / -{m.defect_units} {lang === 'th' ? 'เสีย' : 'Scrap'}
                </span>
              ) : (
                <span className="text-sm font-semibold font-sans text-blue-800 flex items-center gap-0.5">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  +{m.good_units} {lang === 'th' ? 'ชิ้นดี' : 'Good'}
                </span>
              )}
            </div>
          </div>

          {/* Cycle Time */}
          <div className="flex flex-col justify-center text-right">
            <span className="text-sm font-sans font-medium tracking-normal text-slate-600">
              {t.monitor.cycleLabel}
            </span>
            <div className="flex items-center justify-end gap-1 mt-0.5 font-sans">
              <strong className={`text-sm ${cycleColor}`}>{m.cycle_time_sec.toFixed(1)}s</strong>
              <span className="text-slate-600 text-sm">/ {targetSec.toFixed(1)}s</span>
            </div>
          </div>
        </div>

        {/* Cycle Progress Bar */}
        <div className="space-y-1">
          <div className="w-full bg-[#dce3ec] rounded-full h-1.5 overflow-hidden shadow-inner">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                cycleRatio > 1.3 ? 'bg-red-500' : cycleRatio > 1.05 ? 'bg-amber-500' : 'bg-slate-400'
              }`}
              style={{ width: `${cycleProgressPct}%` }}
            />
          </div>
        </div>

        {/* Experimental model outputs are secondary to machine status and measurements. */}
        <details className="machine-details mt-3 border-t border-slate-300/80 pt-3">
          <summary>{lang === 'th' ? 'เซนเซอร์และค่าประเมินจากแบบจำลอง' : 'Sensors and model estimates'}</summary>
          <p className="text-xs text-slate-500 mt-2">{lang === 'th' ? 'ค่าประเมินจากต้นแบบสำหรับข้อมูลจำลอง' : 'Prototype estimates for simulated data'}</p>
        <div className="mt-2 space-y-2">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-700" />
              <span className="text-sm font-sans font-medium text-slate-600">Health Index:</span>
              <span className={`font-sans font-semibold text-sm ${
                m.health_index == null ? 'text-slate-500' : m.health_index >= 75 ? 'text-slate-900' : m.health_index >= 50 ? 'text-amber-800' : 'text-red-700'
              }`}>
                {m.health_index == null ? '—' : `${m.health_index.toFixed(1)}%`}
              </span>
            </div>
            <div className="flex items-center gap-1 text-sm">
              <span className="font-sans font-medium text-slate-600">Defect Risk:</span>
              <span className={`font-sans font-semibold ${
                (m.defect_probability ?? 0) > 0.3 ? 'text-red-700' : 'text-slate-800'
              }`}>
                {m.defect_probability == null ? '—' : `${(m.defect_probability * 100).toFixed(1)}%`}
              </span>
            </div>
          </div>

          {/* Physical Sensors Telemetry Strip */}
          <div className="grid grid-cols-3 gap-1 text-sm bg-[#e4e9f0] p-2 rounded-lg border border-slate-300/80 shadow-xs">
            <div className="flex flex-col">
              <span className="font-sans font-medium text-slate-600">Vib RMS</span>
              <span className="font-sans text-slate-800 font-semibold">{m.vibration_rms == null ? '—' : `${m.vibration_rms.toFixed(2)} mm/s²`}</span>
            </div>
            <div className="flex flex-col">
              <span className="font-sans font-medium text-slate-600">Temp</span>
              <span className="font-sans text-slate-800 font-semibold">{m.bearing_temp_c == null ? '—' : `${m.bearing_temp_c.toFixed(1)} °C`}</span>
            </div>
            <div className="flex flex-col">
              <span className="font-sans font-medium text-slate-600">Press</span>
              <span className="font-sans text-slate-800 font-semibold">{m.press_force_kn == null ? '—' : `${m.press_force_kn.toFixed(0)} kN`}</span>
            </div>
          </div>

          {/* Root Cause Alert Badge */}
          {m.top_root_cause && m.top_root_cause !== 'None' && (
            <div className="text-sm font-sans font-medium px-2.5 py-1.5 rounded-md bg-[#e4e9f0] border border-slate-300 text-blue-800 flex items-center gap-1.5 shadow-xs">
              <AlertTriangle className="w-3.5 h-3.5 text-blue-700 flex-shrink-0" />
              <span className="truncate">RCA: <strong className="font-semibold text-blue-800">{formatRootCause(m.top_root_cause, lang)}</strong></span>
            </div>
          )}
        </div>
        </details>

        {/* Recent five cycle states */}
        <div className="mt-2.5 pt-2 border-t border-slate-300/80 flex items-center justify-between">
          <span className="text-sm font-sans text-slate-500 flex items-center gap-1">
            <Gauge className="w-3 h-3 text-slate-600" />
            <span>{t.monitor.recent5Cycles}</span>
          </span>
          <div className="flex items-center gap-1.5 bg-[#e2e8f0] px-2.5 py-1 rounded-full border border-slate-300 shadow-xs">
            {m.recent_history && m.recent_history.length > 0 ? (
              [...m.recent_history].reverse().map((h, i) => (
                <div
                  key={h.event_id || i}
                  title={`#${h.event_id}: ${getLocalizedStatusName(h.status_code, h.status_name)} (${h.cycle_time_sec}s)`}
                  className="flex flex-col items-center group relative cursor-help"
                >
                  <div className={`w-2 h-2 rounded-full ${getHistoryDotColor(h.category, h.defect_units)}`} />
                </div>
              ))
            ) : (
              <span className="text-sm font-sans text-slate-600">Awaiting</span>
            )}
          </div>
        </div>
        <button type="button" className="machine-select-button" aria-pressed={isSelected} aria-label={`${lang === 'th' ? 'เลือก' : 'Select'} ${m.line_id} ${m.machine_id}`} onClick={() => onSelectMachine(isSelected ? null : machineKey)}>
          {isSelected ? (lang === 'th' ? 'ยกเลิกการเลือกเครื่องนี้' : 'Clear machine selection') : (lang === 'th' ? 'ดูเหตุการณ์ของเครื่องนี้' : 'View machine events')}
        </button>
      </div>
    );
  };

  const lineKeys = Object.keys(lineGroups).sort();
  const gridColsClass = columns === 2
    ? 'grid-cols-1 sm:grid-cols-2'
    : 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-3';

  return (
    <div className="space-y-5">
      {lineKeys.map((lineId) => {
        const lineMachines = lineGroups[lineId];
        const hasBreakdown = lineMachines.some(m => m.category === 'Unplanned Downtime');

        return (
          <div key={lineId} className="space-y-3">
            {/* Line Section Title Bar */}
            <div className="flex flex-wrap gap-3 items-center justify-between px-4 py-3 rounded-lg bg-[#eaf0f6] border border-slate-300/90 shadow-sm">
              <div className="flex items-center space-x-2.5">
                <span className="px-2.5 py-0.5 rounded-full text-sm font-sans font-semibold bg-[#d9e3ee] text-blue-900 border border-slate-300 shadow-xs">
                  {lineId}
                </span>
                <span className="text-sm text-slate-700 font-medium">
                  {getLineSubtitle(lineId)}
                </span>
              </div>
              <div className="flex items-center space-x-2 text-sm font-sans">
                {hasBreakdown ? (
                  <span className="text-red-700 font-semibold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-500 " />
                    {lang === 'th' ? 'มีเหตุขัดข้อง' : 'Incident Active'}
                  </span>
                ) : (
                  <span className="text-blue-800 font-medium flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-700" />
                    {lang === 'th' ? 'ไม่พบเหตุขัดข้องในข้อมูลล่าสุด' : 'No incidents in latest records'}
                  </span>
                )}
              </div>
            </div>

            {/* Machines Grid for this Line */}
            <div className={`machine-grid grid ${gridColsClass} gap-4`}>
              {lineMachines.map(renderMachineCard)}
            </div>
          </div>
        );
      })}
    </div>
  );
};

