import React, { useState } from 'react';
import { LayoutGrid, SplitSquareVertical } from 'lucide-react';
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
}) => {
  const { lang } = useLanguage();
  const [viewMode, setViewMode] = useState<'split' | 'table'>('split');

  const filteredMachines = machines.filter(
    (m) => selectedLine === 'ALL' || m.line_id === selectedLine
  );

  return (
    <div className="space-y-4 max-w-[1750px] mx-auto px-4 lg:px-8 py-4">
      {/* 1. Ultra-Sleek Executive KPI Ribbon (Single Glass Bar) */}
      <KpiOverview kpi={kpi} />

      {/* 2. Alert Banner for shopfloor incidents (if any) */}
      <AlertBanner
        machines={machines}
        isDismissed={isAlertDismissed}
        onDismiss={onDismissAlert}
      />

      {/* 3. Layout View Switcher & Operational Header */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center space-x-2 text-xs font-mono text-slate-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="font-semibold text-slate-300">
            {lang === 'th' ? 'ศูนย์บัญชาการสถานะโรงงานสด (Live Command Center)' : 'Live Shopfloor Command Center'}
          </span>
          <span>•</span>
          <span className="text-slate-500">
            {selectedLine === 'ALL' ? (lang === 'th' ? 'ทุกสายการผลิต' : 'All Production Lines') : selectedLine}
          </span>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center bg-white/[0.04] p-0.5 rounded-full border border-white/10 text-xs font-mono h-8">
          <button
            onClick={() => setViewMode('split')}
            className={`px-3 py-1 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'split'
                ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40 shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <SplitSquareVertical className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'แยก 2 ฝั่ง (Split)' : 'Command Split'}</span>
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`px-3 py-1 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white/15 text-white font-bold border border-white/20 shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{lang === 'th' ? 'ตารางเต็ม (Table)' : 'Full Table'}</span>
          </button>
        </div>
      </div>

      {/* 4. Core Workspace Area */}
      {viewMode === 'split' ? (
        /* Side-by-Side Command Center Split Layout */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4.5 items-start">
          {/* Left: Production Fleet Grouped by Line (~60% width) */}
          <div className="lg:col-span-7 xl:col-span-7">
            <MachineHealthCards
              machines={filteredMachines}
              selectedMachineFilter={selectedMachineFilter}
              onSelectMachine={onSelectMachine}
              activeUpdateKeys={activeUpdateKeys}
              hoveredMachine={hoveredMachine}
              onHoverMachine={onHoverMachine}
            />
          </div>

          {/* Right: Live Telemetry Event Stream Feed (~40% width) */}
          <div className="lg:col-span-5 xl:col-span-5 lg:sticky lg:top-16">
            <TelemetryTable
              events={events}
              newEventIds={newEventIds}
              selectedLine={selectedLine}
              selectedMachineFilter={selectedMachineFilter}
              hoveredMachine={hoveredMachine}
              onHoverMachine={onHoverMachine}
              onSelectMachine={onSelectMachine}
              viewMode="split"
            />
          </div>
        </div>
      ) : (
        /* Traditional Full-Width Stacked Layout */
        <div className="space-y-6">
          <MachineHealthCards
            machines={filteredMachines}
            selectedMachineFilter={selectedMachineFilter}
            onSelectMachine={onSelectMachine}
            activeUpdateKeys={activeUpdateKeys}
            hoveredMachine={hoveredMachine}
            onHoverMachine={onHoverMachine}
          />

          <TelemetryTable
            events={events}
            newEventIds={newEventIds}
            selectedLine={selectedLine}
            selectedMachineFilter={selectedMachineFilter}
            hoveredMachine={hoveredMachine}
            onHoverMachine={onHoverMachine}
            onSelectMachine={onSelectMachine}
            viewMode="table"
          />
        </div>
      )}
    </div>
  );
};
