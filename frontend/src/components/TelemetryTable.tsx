import React, { useState } from 'react';
import {
  Radio,
  Search,
  Download,
  X,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { TelemetryEvent } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface TelemetryTableProps {
  events: TelemetryEvent[];
  newEventIds: Set<number>;
  selectedLine: string;
  selectedMachineFilter: string | null;
  hoveredMachine: string | null;
  onHoverMachine: (machineKey: string | null) => void;
  onSelectMachine: (machineKey: string | null) => void;
  viewMode?: 'split' | 'table';
  onClearTelemetry?: () => Promise<boolean> | void;
}

const MACHINE_ACCENTS: Record<string, { tag: string; border: string }> = {
  CNC_A: { tag: 'text-blue-700 bg-slate-50 border-slate-200', border: 'border-slate-200' },
  CNC_B: { tag: 'text-blue-700 bg-slate-50 border-slate-200', border: 'border-slate-200' },
  ROBOT_ARM: { tag: 'text-blue-700 bg-slate-50 border-slate-200', border: 'border-slate-200' },
};

export const TelemetryTable: React.FC<TelemetryTableProps> = ({
  events,
  newEventIds,
  selectedLine,
  selectedMachineFilter,
  hoveredMachine,
  onHoverMachine,
  onSelectMachine,
  viewMode = 'split',
  onClearTelemetry,
}) => {
  const { t, lang } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [displayLimit, setDisplayLimit] = useState<number>(viewMode === 'split' ? 25 : 10);
  const [isClearModalOpen, setIsClearModalOpen] = useState<boolean>(false);
  const [clearing, setClearing] = useState<boolean>(false);
  const [clearToast, setClearToast] = useState<string | null>(null);

  const handleClearFeed = async () => {
    try {
      setClearing(true);
      if (onClearTelemetry) {
        await onClearTelemetry();
      } else {
        await fetch('/api/telemetry', { method: 'DELETE' });
      }
      setClearToast(t.monitor.clearTelemetrySuccess);
      setIsClearModalOpen(false);
    } catch {
      // ignore
    } finally {
      setClearing(false);
      setTimeout(() => setClearToast(null), 4000);
    }
  };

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

  // Filter events
  const filteredEvents = events.filter((e) => {
    if (selectedLine !== 'ALL' && e.line_id !== selectedLine) return false;
    if (selectedMachineFilter && `${e.line_id}_${e.machine_id}` !== selectedMachineFilter) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchId = String(e.event_id).includes(term);
      const matchMachine = e.machine_id.toLowerCase().includes(term);
      const matchStatus = e.status_name.toLowerCase().includes(term);
      if (!matchId && !matchMachine && !matchStatus) return false;
    }
    return true;
  }).slice(0, displayLimit);

  const getStatusBadge = (category: string, name: string) => {
    if (category === 'Unplanned Downtime') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-sm font-sans font-semibold bg-red-50 text-red-700 border border-red-500/40 shadow-none">
          ● {name}
        </span>
      );
    }
    if (category === 'Planned Maintenance') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-sm font-sans font-medium bg-amber-50 text-amber-800 border border-amber-200">
          ● {name}
        </span>
      );
    }
    if (category === 'Idle') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-sm font-sans font-medium bg-slate-50 text-slate-600 border border-slate-200">
          ● {name}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-sm font-sans font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
        ● {name}
      </span>
    );
  };

  const formatTimestamp = (ts: string) => {
    try {
      const d = new Date(ts);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return ts;
    }
  };

  const exportCSV = () => {
    if (events.length === 0) return;
    const headers = ["event_id", "timestamp", "line_id", "machine_id", "status_name", "category", "good_units", "defect_units", "cycle_time_sec"];
    const rows = events.map(e => [
      e.event_id,
      e.timestamp,
      e.line_id,
      e.machine_id,
      `"${e.status_name}"`,
      `"${e.category}"`,
      e.good_units,
      e.defect_units,
      e.cycle_time_sec
    ].join(","));
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `telemetry_export_${new Date().toISOString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="glass-panel rounded-lg p-4 sm:p-5 flex flex-col h-full">
      {/* Stream Terminal Header Controls */}
      <div className={`flex ${viewMode === 'split' ? 'flex-col gap-3' : 'flex-col sm:flex-row sm:items-center justify-between gap-2.5'} mb-3.5 pb-3 border-b border-slate-300/80`}>
        <div className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#e2e8f0] border border-slate-300 flex items-center justify-center text-blue-900 shadow-xs flex-shrink-0">
            <Radio className="w-4 h-4 " />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight">
                {viewMode === 'split' ? (lang === 'th' ? 'สตรีมข้อมูลดิบสด (Live Stream)' : 'Live Telemetry Stream') : t.monitor.tableTitle}
              </h3>
              <span className="text-sm px-2 py-0.2 rounded-full font-sans font-semibold bg-[#dce3ec] text-blue-900 border border-slate-300 shadow-xs">
                {filteredEvents.length}
              </span>
            </div>
            <p className="text-sm text-slate-600 font-sans">
              {viewMode === 'split' ? (lang === 'th' ? 'สตรีมย้อนหลังแบบ Sub-second' : 'Real-time WebSocket event feed') : t.monitor.tableSubtitle}
            </p>
          </div>
        </div>

        {/* Search, Limit & Export Toolbar */}
        <div className={`flex items-center gap-2 ${viewMode === 'split' ? 'w-full justify-between' : 'flex-wrap sm:flex-nowrap'}`}>
          <div className={`relative ${viewMode === 'split' ? 'flex-1 min-w-[100px]' : ''}`}>
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-600 pointer-events-none" />
            <input
              type="text"
              aria-label={t.monitor.searchPlaceholder}
              placeholder={t.monitor.searchPlaceholder}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`bg-[#edf1f6] border border-slate-300 rounded-lg pl-8 pr-7 h-8 text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:border-blue-600 focus:bg-[#f4f6f9] shadow-xs ${
                viewMode === 'split' ? 'w-full' : 'w-32 sm:w-40'
              } transition-all`}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 transform -translate-y-1/2 text-slate-600 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label={lang === 'th' ? 'จำนวนเหตุการณ์ที่แสดง' : 'Number of events to display'}
            value={displayLimit}
            onChange={(e) => setDisplayLimit(Number(e.target.value))}
            className="bg-[#edf1f6] border border-slate-300 rounded-lg px-2.5 h-8 text-sm text-slate-700 font-sans focus:outline-none focus:border-blue-600 cursor-pointer flex-shrink-0 shadow-xs"
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>

          <button
            onClick={exportCSV}
            title={lang === 'th' ? "ส่งออกเป็น CSV" : "Export CSV"}
            className="w-8 h-8 rounded-lg bg-[#edf1f6] hover:bg-[#e2e8f0] text-slate-700 hover:text-slate-900 border border-slate-300 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0 shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => setIsClearModalOpen(true)}
            disabled={events.length === 0}
            title={t.monitor.btnClearTelemetry}
            className="flex items-center gap-1.5 px-3 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 text-sm font-sans font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs flex-shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-700" />
            <span className={viewMode === 'split' ? "hidden xl:inline" : "hidden sm:inline"}>{t.monitor.btnClearTelemetry}</span>
          </button>
        </div>
      </div>

      {/* Clear Toast Banner */}
      {clearToast && (
        <div className="mb-3 p-2.5 rounded-lg bg-[#dce3ec] border border-slate-300 text-blue-900 text-sm font-sans flex items-center justify-between shadow-xs">
          <span>{clearToast}</span>
          <button onClick={() => setClearToast(null)} className="font-semibold opacity-70 hover:opacity-100 px-1">✕</button>
        </div>
      )}

      {/* Active Filter Indicator */}
      {selectedMachineFilter && (
        <div className="mb-3 flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#dce3ec] border border-slate-300 text-sm font-sans shadow-xs">
          <span className="text-blue-900 font-medium">
            {t.monitor.showingRows(selectedMachineFilter)}
          </span>
          <button
            onClick={() => onSelectMachine(null)}
            className="text-blue-900 hover:text-slate-900 font-semibold cursor-pointer"
          >
            ✕ {lang === 'th' ? 'ล้างตัวกรอง' : 'Clear'}
          </button>
        </div>
      )}

      {/* Display Mode Switch: Split Stream View vs Full Table View */}
      {viewMode === 'split' ? (
        /* Split View: Real-Time Scrolling Card Stream */
        <div className="flex-1 overflow-y-auto max-h-[560px] space-y-2 pr-1 divide-y divide-slate-200">
          {filteredEvents.length === 0 ? (
            <div className="py-16 text-center text-slate-500 font-sans text-sm flex flex-col items-center justify-center space-y-2">
              <Radio className="w-6 h-6 text-slate-600 " />
              <p className="text-slate-600 font-medium">
                {events.length === 0
                  ? (lang === 'th' ? 'ข้อมูลจำลองถูกล้างเรียบร้อยแล้ว' : 'Simulated telemetry cleared')
                  : t.monitor.noEvents}
              </p>
              <p className="text-sm text-slate-600 max-w-[260px]">
                {events.length === 0
                  ? (lang === 'th' ? 'เปิดรัน python simulator.py เพื่อเริ่มรับสัญญาณจำลองใหม่จาก ID #1' : 'Run python simulator.py to stream fresh events from ID #1')
                  : ''}
              </p>
            </div>
          ) : (
            filteredEvents.map((e, index) => {
              const machineKey = `${e.line_id}_${e.machine_id}`;
              const isNew = newEventIds.has(e.event_id);
              const hasDefect = e.defect_units > 0;
              const isJam = e.category === 'Unplanned Downtime';
              const isHovered = hoveredMachine === machineKey;
              const localizedStatus = getLocalizedStatusName(e.status_code, e.status_name);

              const accent = MACHINE_ACCENTS[e.machine_id] || {
                tag: 'text-slate-600 bg-slate-50 border-slate-200',
                border: 'border-slate-200'
              };

              return (
                <div
                  key={e.event_id}
                  onMouseEnter={() => onHoverMachine(machineKey)}
                  onMouseLeave={() => onHoverMachine(null)}
                  onClick={() => onSelectMachine(selectedMachineFilter === machineKey ? null : machineKey)}
                  className={`p-2.5 rounded-lg border transition-all duration-150 cursor-pointer text-sm font-sans space-y-1.5 shadow-xs hover:shadow-sm ${
                    isNew
                      ? (isJam ? 'bg-red-100/80 border-red-300' : 'bg-[#e4ebf3] border-slate-300')
                      : isHovered
                      ? 'bg-[#e2e9f2] border-blue-400'
                      : 'bg-[#edf1f6] border-slate-300/80 hover:bg-[#e4ebf3] hover:border-slate-400'
                  }`}
                >
                  {/* Event Top: ID, Time, Machine Badge */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      {index === 0 && (
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-700 " />
                      )}
                      <span className="font-semibold text-slate-800">#{e.event_id}</span>
                      <span className="text-sm text-slate-500">{formatTimestamp(e.timestamp)}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-sm text-slate-600">{e.line_id}</span>
                      <span className={`px-2 py-0.2 rounded-md border text-sm font-semibold ${accent.tag}`}>
                        {e.machine_id}
                      </span>
                    </div>
                  </div>

                  {/* Event Bottom: Status, Output, Cycle */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                    <div>{getStatusBadge(e.category, localizedStatus)}</div>
                    <div className="flex items-center gap-2.5 text-sm">
                      <span className="text-blue-700 font-semibold">+{e.good_units}</span>
                      {hasDefect && (
                        <span className="text-red-700 font-semibold">-{e.defect_units}</span>
                      )}
                      <span className="text-slate-600">{e.cycle_time_sec.toFixed(1)}s</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* Full Table Mode: Traditional Wide Table View */
        <div className="overflow-x-auto flex-1 border border-slate-300 rounded-lg bg-[#edf1f6] shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#e2e8f0] text-slate-700 text-sm font-sans tracking-normal border-b border-slate-300">
                <th className="py-3 px-3.5">{t.monitor.colEventId}</th>
                <th className="py-3 px-3.5">{t.monitor.colTime}</th>
                <th className="py-3 px-3.5">{t.monitor.colLine}</th>
                <th className="py-3 px-3.5">{t.monitor.colMachine}</th>
                <th className="py-3 px-3.5">{t.monitor.colStatus}</th>
                <th className="py-3 px-3.5 text-right">{t.monitor.colGood}</th>
                <th className="py-3 px-3.5 text-right">{t.monitor.colDefect}</th>
                <th className="py-3 px-3.5 text-right">{t.monitor.colCycle}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/80 text-sm font-sans">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-500 font-sans text-sm">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <Radio className="w-6 h-6 text-slate-600 " />
                      <p className="text-slate-600 font-medium">
                        {events.length === 0
                          ? (lang === 'th' ? 'ข้อมูลจำลองถูกล้างเรียบร้อยแล้ว' : 'Simulated telemetry has been cleared')
                          : t.monitor.noEvents}
                      </p>
                      <p className="text-sm text-slate-600">
                        {events.length === 0
                          ? (lang === 'th' ? 'เปิดรัน python simulator.py เพื่อเริ่มรับสัญญาณจำลองรอบใหม่จาก Event ID #1' : 'Run python simulator.py to stream fresh events starting from ID #1')
                          : ''}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredEvents.map((e, index) => {
                  const machineKey = `${e.line_id}_${e.machine_id}`;
                  const isNew = newEventIds.has(e.event_id);
                  const hasDefect = e.defect_units > 0;
                  const isJam = e.category === 'Unplanned Downtime';
                  const isHovered = hoveredMachine === machineKey;
                  const isDimmed = hoveredMachine && !isHovered;
                  const localizedStatus = getLocalizedStatusName(e.status_code, e.status_name);

                  const accent = MACHINE_ACCENTS[e.machine_id] || {
                    tag: 'text-slate-600 bg-slate-50 border-slate-200',
                    border: 'border-slate-200'
                  };

                  return (
                    <tr
                      key={e.event_id}
                      onMouseEnter={() => onHoverMachine(machineKey)}
                      onMouseLeave={() => onHoverMachine(null)}
                      onClick={() => onSelectMachine(selectedMachineFilter === machineKey ? null : machineKey)}
                      className={`cursor-pointer transition-all duration-150 ${
                        isNew
                          ? (isJam ? 'bg-red-50' : 'bg-slate-50')
                          : isHovered
                          ? 'bg-slate-100'
                          : 'hover:bg-slate-50'
                      } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
                    >
                      <td className="py-3 px-3.5 font-semibold text-slate-600">
                        <div className="flex items-center gap-1.5">
                          {index === 0 && (
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-700 " />
                          )}
                          <span>#{e.event_id}</span>
                          {index === 0 && (
                            <span className="text-sm px-1.5 py-0.2 rounded-full bg-slate-50 text-blue-700 border border-slate-200 font-semibold">
                              {t.monitor.newBadge}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-slate-600">
                        {formatTimestamp(e.timestamp)}
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-slate-600">
                        {e.line_id}
                      </td>
                      <td className="py-3 px-3.5 font-semibold">
                        <span className={`px-2 py-0.5 rounded-md border text-sm font-sans font-semibold ${accent.tag}`}>
                          {e.machine_id}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        {getStatusBadge(e.category, localizedStatus)}
                      </td>
                      <td className="py-3 px-3.5 text-right text-blue-700 font-semibold">
                        {e.good_units}
                      </td>
                      <td className={`py-3 px-3.5 text-right font-semibold ${
                        hasDefect ? 'text-red-700' : 'text-slate-600'
                      }`}>
                        {e.defect_units}
                      </td>
                      <td className="py-3 px-3.5 text-right text-slate-600 font-semibold">
                        {e.cycle_time_sec.toFixed(2)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Stream Footer Sync Status */}
      <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between text-sm font-sans text-slate-500">
        <span>{t.monitor.showingCount(filteredEvents.length, events.length)}</span>
        <span className="flex items-center gap-1.5 text-blue-700 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-700  shadow-none" />
          {t.monitor.wsSyncedNotice}
        </span>
      </div>

      {/* Confirmation Modal for Clearing Simulated Telemetry */}
      {isClearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div role="dialog" aria-modal="true" aria-label={t.monitor.confirmClearTelemetryTitle} className="bg-[#f4f6f9] border border-slate-300 rounded-xl w-full max-w-md p-6 shadow-2xl flex flex-col space-y-5">
            <div className="flex items-start space-x-3.5">
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 flex-shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900 tracking-tight">
                  {t.monitor.confirmClearTelemetryTitle}
                </h3>
                <p className="text-sm text-slate-600 font-sans leading-relaxed">
                  {t.monitor.confirmClearTelemetryDesc}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#e8edf4] border border-slate-300 text-sm text-slate-700 space-y-1.5 font-sans">
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'ข้อมูลที่จะล้าง' : 'Data to clear'}</span>
                <span className="font-semibold">{lang === 'th' ? 'เหตุการณ์ทุกสายการผลิต' : 'Events across all lines'}</span>
              </div>
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'เหตุการณ์ที่แสดงในขณะนี้' : 'Events currently displayed'}</span>
                <span className="font-semibold">{events.length}</span>
              </div>
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'หลังล้างข้อมูล' : 'After clearing'}</span>
                <span className="text-blue-900 font-sans font-semibold">
                  {lang === 'th' ? 'เริ่มหมายเลขรายการใหม่ที่ 1' : 'Event numbering restarts at 1'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsClearModalOpen(false)}
                disabled={clearing}
                className="px-4 py-2 rounded-lg bg-[#e2e8f0] hover:bg-[#d8e0eb] border border-slate-300 text-slate-700 hover:text-slate-900 text-sm font-sans font-medium transition-all cursor-pointer shadow-xs"
              >
                {t.common.close}
              </button>
              <button
                type="button"
                onClick={handleClearFeed}
                disabled={clearing}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-sans font-semibold shadow-sm transition-all cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{clearing ? (lang === 'th' ? 'กำลังล้าง...' : 'Clearing...') : t.monitor.btnConfirmClearTelemetry}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
