import React, { useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { AlertBanner } from '../components/AlertBanner';
import { KpiOverview } from '../components/KpiOverview';
import { MachineHealthCards } from '../components/MachineHealthCards';
import { TelemetryTable } from '../components/TelemetryTable';
import { MachineHealth, TelemetryEvent, KPISummary } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface MonitorPageProps {
  machines: MachineHealth[];
  events: TelemetryEvent[];
  newEventIds: Set<number>;
  activeUpdateKeys: Set<string>;
  hoveredMachine: string | null;
  onHoverMachine: (machineKey: string | null) => void;
  selectedMachineFilter: string | null;
  onSelectMachine: (machineId: string | null) => void;
  selectedLine: string;
  kpi: KPISummary | null;
  isAlertDismissed: boolean;
  onDismissAlert: () => void;
  onClearTelemetry?: () => Promise<boolean> | void;
}

export const MonitorPage: React.FC<MonitorPageProps> = ({
  machines,
  events,
  newEventIds,
  activeUpdateKeys,
  hoveredMachine,
  onHoverMachine,
  selectedMachineFilter,
  onSelectMachine,
  selectedLine,
  kpi,
  isAlertDismissed,
  onDismissAlert,
  onClearTelemetry,
}) => {
  const { lang } = useLanguage();
  const { hash } = useLocation();
  const [viewMode, setViewMode] = useState<'matrix' | 'split' | 'table'>(hash === '#events' ? 'table' : 'split');

  const filteredMachines = machines.filter(
    (m) => selectedLine === 'ALL' || m.line_id === selectedLine
  );

  return (
    <div className="workspace-page space-y-6">
      <div className="workspace-title"><div><h1>{lang === 'th' ? 'ติดตามสถานะเครื่องจักร' : 'Machine monitoring'}</h1><p>{lang === 'th' ? 'เลือกเครื่องจักรเพื่อดูเหตุการณ์ล่าสุดและค่าจากเซนเซอร์' : 'Select a machine to inspect its recent events and sensor readings.'}</p></div></div>
      {filteredMachines.length === 0 && <div className="empty-workspace"><LayoutGrid size={28} /><h2>{lang === 'th' ? 'ยังไม่มีข้อมูลเครื่องจักรในมุมมองนี้' : 'No machine data in this view'}</h2><p>{lang === 'th' ? 'ตรวจสอบตัวกรองและ API จากนั้นเปิด monitor และ simulator บนเครื่อง หรือสร้างประวัติจำลองเพื่อสำรวจกราฟ OEE' : 'Check the filter and API, then start the local monitor and simulator. You can also seed history to explore OEE charts.'}</p><Link to="/#start-guide" className="secondary-button">{lang === 'th' ? 'ดูวิธีเริ่มต้น' : 'View setup guide'}</Link></div>}

      {/* 2. Alert Banner for shopfloor incidents (if any) */}
      <AlertBanner
        machines={filteredMachines}
        isDismissed={isAlertDismissed}
        onDismiss={onDismissAlert}
      />

      {/* 3. Single Unified Command Toolbar (No Subheader Soup!) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1 py-1">
        {/* Left: Operational Title + Unit count + Filter chip */}
        <div className="flex items-center flex-wrap gap-2.5">
          <div className="flex items-center space-x-2">
            <h2 className="text-base font-semibold tracking-tight text-slate-900 font-sans">
              {lang === 'th' ? 'เครื่องจักรในสายการผลิต' : 'Production line machines'}
            </h2>
            <span className="chart-active-metric">
              {filteredMachines.length} {lang === 'th' ? 'เครื่องจักร' : 'Units'}
            </span>
          </div>

          <span className="text-slate-500 hidden md:inline">•</span>

          {/* Scope Indicator */}
          <span className="text-sm font-sans text-slate-600 hidden md:inline">
            {selectedLine === 'ALL' ? (lang === 'th' ? 'ทุกสายการผลิต' : 'All Production Lines') : selectedLine}
          </span>

          {/* Integrated Active Filter Chip */}
          {selectedMachineFilter && (
            <div className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 rounded-full bg-[#dce3ec] border border-slate-300 text-blue-900 text-sm font-sans font-medium shadow-xs">
              <span>{lang === 'th' ? 'กรองเฉพาะ:' : 'Filter:'} <strong>{selectedMachineFilter}</strong></span>
              <button
                onClick={() => onSelectMachine(null)}
                className="w-4 h-4 rounded-full bg-slate-200 hover:bg-slate-300 text-blue-900 flex items-center justify-center text-sm cursor-pointer transition-colors"
                title="Clear Filter"
              >
                ✕
              </button>
            </div>
          )}
        </div>

        <div className="view-switch" role="group" aria-label={lang === 'th' ? 'มุมมองเครื่องจักร' : 'Machine view'}>
          {([
            ['matrix', lang === 'th' ? 'การ์ดเครื่องจักร' : 'Machine cards'],
            ['split', lang === 'th' ? 'การ์ดและตาราง' : 'Cards and table'],
            ['table', lang === 'th' ? 'ตารางเหตุการณ์' : 'Event table'],
          ] as const).map(([mode, label]) => (
            <button key={mode} onClick={() => setViewMode(mode)} aria-pressed={viewMode === mode}>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className={viewMode === 'split' ? 'monitor-workbench' : 'space-y-5'}>
        {viewMode !== 'table' && (
          <div className="workbench-machines">
            <MachineHealthCards machines={filteredMachines} selectedMachineFilter={selectedMachineFilter}
              onSelectMachine={onSelectMachine} activeUpdateKeys={activeUpdateKeys}
              hoveredMachine={hoveredMachine} onHoverMachine={onHoverMachine}
              columns={viewMode === 'split' ? 2 : 3} />
          </div>
        )}
        <div className={viewMode === 'split' ? 'monitor-feed-dock' : ''}>
          <TelemetryTable events={events} newEventIds={newEventIds} selectedLine={selectedLine}
            selectedMachineFilter={selectedMachineFilter} hoveredMachine={hoveredMachine}
            onHoverMachine={onHoverMachine} onSelectMachine={onSelectMachine}
            viewMode={viewMode === 'split' ? 'split' : 'table'} onClearTelemetry={onClearTelemetry} />
        </div>
      </div>
      {kpi && (
        <section>
          <div className="section-heading"><h2>{lang === 'th' ? 'สรุปการผลิต' : 'Production summary'}</h2></div>
          <KpiOverview kpi={kpi} />
        </section>
      )}
    </div>
  );
};
