import React, { useState } from 'react';
import { LayoutGrid, SplitSquareVertical, Table2 } from 'lucide-react';
import { Link } from 'react-router-dom';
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
  const [viewMode, setViewMode] = useState<'matrix' | 'split' | 'table'>('matrix');

  const filteredMachines = machines.filter(
    (m) => selectedLine === 'ALL' || m.line_id === selectedLine
  );

  return (
    <div className="space-y-6 max-w-[1750px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
      <div className="page-intro"><span className="eyebrow text-blue-700">MACHINE MONITOR / 02</span><h1>{lang === 'th' ? 'ติดตามสถานะเครื่องจักร' : 'Machine monitoring'}</h1><p>{lang === 'th' ? 'ตรวจสอบข้อมูลล่าสุดจากแต่ละเครื่อง เลือก “ดูเหตุการณ์ของเครื่องนี้” เพื่อกรองตารางด้านล่าง' : 'Inspect the latest machine data. Choose “View machine events” to filter the table below.'}</p></div>
      {filteredMachines.length === 0 && <div className="empty-workspace"><LayoutGrid size={28} /><h2>{lang === 'th' ? 'ยังไม่มีข้อมูลเครื่องจักรในมุมมองนี้' : 'No machine data in this view'}</h2><p>{lang === 'th' ? 'ตรวจสอบตัวกรองและ API จากนั้นเปิด monitor และ simulator บนเครื่อง หรือสร้างประวัติจำลองเพื่อสำรวจกราฟ OEE' : 'Check the filter and API, then start the local monitor and simulator. You can also seed history to explore OEE charts.'}</p><Link to="/#start-guide" className="secondary-button">{lang === 'th' ? 'ดูวิธีเริ่มต้น' : 'View setup guide'}</Link></div>}
      {/* 1. Spacious Executive KPI Glass Metric Cards */}
      <KpiOverview kpi={kpi} />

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
            <span className="h-2 w-2 bg-blue-700 rounded-xs" />
            <h2 className="text-base font-semibold tracking-tight text-slate-900 font-sans">
              {lang === 'th' ? 'เครื่องจักรในสายการผลิต' : 'Production line machines'}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-sm font-sans font-semibold bg-[#dce3ec] text-slate-700 border border-slate-300 shadow-xs">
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

        {/* Right: Modern 3-Way View Switcher */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 bg-[#d9e0ea] p-1 rounded-lg border border-slate-300/90 shadow-inner text-sm font-sans">
          <button
            onClick={() => setViewMode('matrix')}
            aria-pressed={viewMode === 'matrix'}
            className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'matrix'
                ? 'bg-[#f4f6f9] text-blue-900 font-semibold border border-slate-300 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#e4ebf3]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'การ์ดเครื่องจักร' : 'Machine cards'}</span>
          </button>
          <button
            onClick={() => setViewMode('split')}
            aria-pressed={viewMode === 'split'}
            className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'split'
                ? 'bg-[#f4f6f9] text-blue-900 font-semibold border border-slate-300 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#e4ebf3]'
            }`}
          >
            <SplitSquareVertical className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'การ์ดและตาราง' : 'Cards and table'}</span>
          </button>
          <button
            onClick={() => setViewMode('table')}
            aria-pressed={viewMode === 'table'}
            className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'table'
                ? 'bg-[#f4f6f9] text-slate-900 font-semibold border border-slate-300 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#e4ebf3]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'ตารางเหตุการณ์' : 'Event table'}</span>
          </button>
        </div>
      </div>

      {/* 4. Core Workspace Area by View Mode */}
      {viewMode === 'matrix' && (
        /* Fleet Studio Mode: Full Width Spacious Cards (~440px) + Live Telemetry Dock */
        <div className="space-y-7">
          <MachineHealthCards
            machines={filteredMachines}
            selectedMachineFilter={selectedMachineFilter}
            onSelectMachine={onSelectMachine}
            activeUpdateKeys={activeUpdateKeys}
            hoveredMachine={hoveredMachine}
            onHoverMachine={onHoverMachine}
            columns={3}
          />

          <div className="pt-2">
            <TelemetryTable
              events={events}
              newEventIds={newEventIds}
              selectedLine={selectedLine}
              selectedMachineFilter={selectedMachineFilter}
              hoveredMachine={hoveredMachine}
              onHoverMachine={onHoverMachine}
              onSelectMachine={onSelectMachine}
              viewMode="table"
              onClearTelemetry={onClearTelemetry}
            />
          </div>
        </div>
      )}

      {viewMode === 'split' && (
        /* Balanced Split Rail Mode: Left 7 cols (2-cols cards) + Right 5 cols (Stream Feed) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7">
            <MachineHealthCards
              machines={filteredMachines}
              selectedMachineFilter={selectedMachineFilter}
              onSelectMachine={onSelectMachine}
              activeUpdateKeys={activeUpdateKeys}
              hoveredMachine={hoveredMachine}
              onHoverMachine={onHoverMachine}
              columns={2}
            />
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-16">
            <TelemetryTable
              events={events}
              newEventIds={newEventIds}
              selectedLine={selectedLine}
              selectedMachineFilter={selectedMachineFilter}
              hoveredMachine={hoveredMachine}
              onHoverMachine={onHoverMachine}
              onSelectMachine={onSelectMachine}
              viewMode="split"
              onClearTelemetry={onClearTelemetry}
            />
          </div>
        </div>
      )}

      {viewMode === 'table' && (
        /* Full Data Table Explorer Mode */
        <div className="space-y-6">
          <TelemetryTable
            events={events}
            newEventIds={newEventIds}
            selectedLine={selectedLine}
            selectedMachineFilter={selectedMachineFilter}
            hoveredMachine={hoveredMachine}
            onHoverMachine={onHoverMachine}
            onSelectMachine={onSelectMachine}
            viewMode="table"
            onClearTelemetry={onClearTelemetry}
          />
        </div>
      )}
    </div>
  );
};
