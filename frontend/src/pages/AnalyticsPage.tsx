import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import {
  BarChart3,
  SlidersHorizontal,
  Gauge,
  Target,
  Layers,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import { OeeTrendChart } from '../components/OeeTrendChart';
import { HourlyOEE } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { Link } from 'react-router-dom';

interface AnalyticsPageProps {
  oeeData: HourlyOEE[];
  selectedLine: string;
  onClearOee?: () => Promise<boolean>;
  onRefreshOee?: () => void;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  oeeData,
  selectedLine,
  onClearOee,
  onRefreshOee,
}) => {
  const { t, lang } = useLanguage();
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearToast, setClearToast] = useState<string | null>(null);

  const handleConfirmClear = async () => {
    if (!onClearOee) return;
    setClearing(true);
    const success = await onClearOee();
    setClearing(false);
    setIsClearModalOpen(false);
    if (success) {
      setClearToast(t.analytics.clearOeeSuccess);
      setTimeout(() => setClearToast(null), 5000);
    }
  };

  // Compute latest hour metrics for each machine
  const latestByMachine = useMemo(() => {
    const map: Record<string, HourlyOEE> = {};
    const filtered = oeeData.filter(d => selectedLine === 'ALL' || d.line_id === selectedLine);
    filtered.forEach((row) => {
      const key = `${row.line_id} ${row.machine_id}`;
      if (!map[key] || new Date(row.hour_bucket) > new Date(map[key].hour_bucket)) {
        map[key] = row;
      }
    });
    return Object.values(map);
  }, [oeeData, selectedLine]);

  const pillarChartData = useMemo(() => {
    return latestByMachine.map((m) => ({
      name: `${m.line_id} ${m.machine_id}`,
      Availability: m.availability_pct,
      Performance: m.performance_pct,
      Quality: m.quality_pct,
      OEE: m.oee_pct,
      produced: m.total_produced_units,
      good: m.total_good_units,
      defects: m.total_defect_units,
      downtime: m.unplanned_downtime_sec,
    }));
  }, [latestByMachine]);

  return (
    <div className="space-y-6 max-w-[1750px] mx-auto px-4 lg:px-8 py-6 pb-14">
      {latestByMachine.length === 0 && <div className="operations-notice"><BarChart3 size={22} /><div><strong>{lang === 'th' ? 'ยังไม่มีผล OEE สำหรับสายการผลิตที่เลือก' : 'No OEE results for the selected scope'}</strong><p>{lang === 'th' ? 'เมื่อมีข้อมูลแล้ว ให้คำนวณ OEE ในหน้าจัดการข้อมูล หรือสร้างประวัติจำลอง 8 ชั่วโมงเพื่อสำรวจกราฟ' : 'Calculate OEE in Data operations once telemetry is available, or seed 8 hours of demo history to explore the charts.'}</p></div><Link to="/operations">{lang === 'th' ? 'จัดการข้อมูล' : 'Data operations'}</Link></div>}
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-semibold text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-blue-700" />
            <span>{t.analytics.pageTitle}</span>
          </h1>
          <p className="text-sm sm:text-sm text-slate-600 font-sans mt-0.5">
            {t.analytics.pageSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-slate-600 font-sans text-sm font-medium">
            {t.analytics.activeScope} <strong className="text-blue-700 font-sans">{selectedLine}</strong>
          </span>

          {onRefreshOee && (
            <button
              onClick={onRefreshOee}
              title={lang === 'th' ? 'รีเฟรชข้อมูล OEE' : 'Refresh OEE Data'}
              className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}

          {onClearOee && (
            <button
              onClick={() => setIsClearModalOpen(true)}
              disabled={oeeData.length === 0}
              title={t.analytics.btnClearOeeData}
              className="flex items-center gap-1.5 px-3.5 h-8 rounded-full bg-rose-50 hover:bg-rose-50  text-rose-700 hover:text-rose-700 border border-rose-500/30 hover:border-rose-500/50 text-sm font-sans font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-none flex-shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-700" />
              <span>{t.analytics.btnClearOeeData}</span>
            </button>
          )}
        </div>
      </div>

      {/* Clear Toast Banner */}
      {clearToast && (
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-blue-700 text-sm font-sans flex items-center justify-between  shadow-none">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-700 flex-shrink-0" />
            <span>{clearToast}</span>
          </div>
          <button onClick={() => setClearToast(null)} className="font-semibold opacity-70 hover:opacity-100 px-1.5">✕</button>
        </div>
      )}

      {/* Main OEE Trend Chart (Line / Bar / Matrix) */}
      <div className="min-h-[480px]">
        <OeeTrendChart oeeData={oeeData} selectedLine={selectedLine} />
      </div>

      {/* OEE 3-Pillars Deep Dive Section */}
      <div className="glass-panel rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-lg bg-[#e2e8f0] border border-slate-300 text-blue-900 shadow-xs">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 tracking-tight">
                {t.analytics.pillarSectionTitle}
              </h2>
              <p className="text-sm text-slate-600 font-sans">
                {t.analytics.pillarSectionSubtitle}
              </p>
            </div>
          </div>
          <span className="text-sm font-sans text-slate-700 bg-[#e2e8f0] px-3 py-1 rounded-full border border-slate-300 shadow-xs">
            {t.analytics.pillarFormula}
          </span>
        </div>

        {/* Pillars Comparison Bar Chart */}
        <div className="h-72 w-full">
          {pillarChartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm font-sans text-slate-500">
              {t.analytics.noData}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pillarChartData} margin={{ top: 10, right: 10, left: -15, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.4} vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#64748b"
                  fontSize={11}
                  interval={0}
                />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    const item = pillarChartData.find(d => d.name === label);
                    return (
                      <div className="bg-white border border-slate-200 rounded-lg p-3 text-sm font-sans shadow-none text-slate-800">
                        <p className="font-semibold text-slate-900 border-b border-slate-200 pb-1 mb-2">{label}</p>
                        <div className="space-y-1">
                          {payload.map((p: any, idx: number) => (
                            <div key={idx} className="flex justify-between gap-4" style={{ color: p.color }}>
                              <span>{p.name}:</span>
                              <span className="font-semibold text-slate-900">{Number(p.value).toFixed(1)}%</span>
                            </div>
                          ))}
                        </div>
                        {item && (
                          <div className="mt-2 pt-2 border-t border-slate-200 text-sm text-slate-600 space-y-0.5">
                            <div>{lang === 'th' ? 'ยอดผลิต' : 'Produced'}: {item.produced} ({lang === 'th' ? 'ดี' : 'Good'}: {item.good}, {lang === 'th' ? 'เสีย' : 'Scrap'}: {item.defects})</div>
                            <div>{lang === 'th' ? 'เวลาหยุดฉุกเฉิน' : 'Unplanned Downtime'}: {item.downtime}s</div>
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono' }} />
                <Bar dataKey="Availability" name={lang === 'th' ? 'ความพร้อม (A)' : 'Availability'} fill="#0369a1" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Performance" name={lang === 'th' ? 'ประสิทธิภาพ (P)' : 'Performance'} fill="#1e40af" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Quality" name={lang === 'th' ? 'คุณภาพ (Q)' : 'Quality'} fill="#075985" radius={[3, 3, 0, 0]} />
                <Bar dataKey="OEE" name="OEE" fill="#0284c7" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Machine Breakdown Metric Cards (Scorecards with Mini Progress Bars) */}
        <div className="border-t border-slate-200 pt-4.5 mt-2">
          <div className="flex items-center justify-between mb-3.5">
            <span className="text-sm font-semibold text-slate-600 font-sans flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-blue-700" />
              <span>{lang === 'th' ? 'คะแนนแจกแจงรายเครื่องจักร (Machine Pillar Scorecards)' : 'Machine Pillar Scorecards'}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 lg:gap-4">
            {pillarChartData.map((m) => {
              const parts = m.name.split(' ');
              const lineName = parts.length > 1 ? parts[0] : '';
              const machineName = parts.length > 1 ? parts.slice(1).join(' ') : m.name;

              return (
                <div
                  key={m.name}
                  className="p-4 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-50 hover:border-slate-200 text-sm font-sans transition-all shadow-none space-y-3"
                >
                  {/* Card Header */}
                  <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-900 tracking-wide">{machineName}</span>
                      {lineName && (
                        <span className="text-sm px-1.5 py-0.5 rounded bg-slate-50 text-slate-600 border border-slate-200 font-sans">
                          {lineName}
                        </span>
                      )}
                    </div>
                    <span className={`font-semibold px-2 py-0.5 rounded-md text-sm ${
                      m.OEE >= 85
                        ? 'bg-slate-50 text-blue-700 border border-slate-200 shadow-none'
                        : m.OEE >= 60
                          ? 'bg-slate-50 text-blue-700 border border-slate-200'
                          : 'bg-red-50 text-red-700 border border-red-500/40'
                    }`}>
                      OEE {m.OEE.toFixed(1)}%
                    </span>
                  </div>

                  {/* 3 Pillars with Mini Progress Bars */}
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-600">{lang === 'th' ? 'ความพร้อม (A)' : 'Availability (A)'}</span>
                        <span className="font-semibold text-blue-700">{m.Availability.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-50 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-700 transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, m.Availability))}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-600">{lang === 'th' ? 'ประสิทธิภาพ (P)' : 'Performance (P)'}</span>
                        <span className="font-semibold text-blue-700">{m.Performance.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-50 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-700 transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, m.Performance))}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-600">{lang === 'th' ? 'คุณภาพ (Q)' : 'Quality (Q)'}</span>
                        <span className="font-semibold text-blue-700">{m.Quality.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-slate-50 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-700 transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, m.Quality))}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-sans text-slate-600">
                    <span>{lang === 'th' ? 'ชิ้นงานดี' : 'Good'}: <strong className="text-slate-800">{m.good}</strong> / {m.produced}</span>
                    <span>{lang === 'th' ? 'เวลาหยุด' : 'Downtime'}: <strong className={m.downtime > 0 ? 'text-rose-700' : 'text-slate-600'}>{m.downtime}s</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Benchmark Standards & Reference Grid (Balanced 2-Column Split) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-panel rounded-lg p-5 sm:p-6 shadow-none flex flex-col justify-between space-y-3">
          <div className="flex items-center space-x-2 text-slate-900 font-semibold text-sm">
            <Target className="w-4 h-4 text-blue-700" />
            <span>{t.analytics.benchmarksTitle}</span>
          </div>
          <div className="overflow-x-auto text-sm font-sans border border-slate-200 rounded-lg bg-slate-50">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-3.5">{t.analytics.colMachineType}</th>
                  <th className="py-3 px-3.5">{t.analytics.colTargetCycle}</th>
                  <th className="py-3 px-3.5">{t.analytics.colHourlyRate}</th>
                  <th className="py-3 px-3.5">{t.analytics.colTolerance}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-600">
                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-3.5 font-semibold text-blue-700">
                    {lang === 'th' ? 'เครื่องกัด CNC_A' : 'CNC Milling Machine A'}
                  </td>
                  <td className="py-3 px-3.5 font-semibold">12.0s</td>
                  <td className="py-3 px-3.5">300 {lang === 'th' ? 'ชิ้น/ชม.' : 'units/hr'}</td>
                  <td className="py-3 px-3.5 text-blue-700">± 1.5s</td>
                </tr>
                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-3.5 font-semibold text-blue-700">
                    {lang === 'th' ? 'เครื่องกลึง CNC_B' : 'CNC Lathe Machine B'}
                  </td>
                  <td className="py-3 px-3.5 font-semibold">15.0s</td>
                  <td className="py-3 px-3.5">240 {lang === 'th' ? 'ชิ้น/ชม.' : 'units/hr'}</td>
                  <td className="py-3 px-3.5 text-blue-700">± 2.0s</td>
                </tr>
                <tr className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-3.5 font-semibold text-blue-700">
                    {lang === 'th' ? 'แขนกลประกอบ ROBOT_ARM' : 'Robotic Assembly Arm'}
                  </td>
                  <td className="py-3 px-3.5 font-semibold">8.0s</td>
                  <td className="py-3 px-3.5">450 {lang === 'th' ? 'ชิ้น/ชม.' : 'units/hr'}</td>
                  <td className="py-3 px-3.5 text-blue-700">± 1.0s</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-panel rounded-lg p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div className="flex items-center space-x-2 text-slate-900 font-semibold text-sm">
            <Gauge className="w-4 h-4 text-blue-800" />
            <span>{t.analytics.thresholdsTitle}</span>
          </div>
          <div className="space-y-3 text-sm font-sans">
            <div className="p-3.5 rounded-lg bg-[#e2e8f0] border border-slate-300 text-blue-950 leading-relaxed shadow-xs">
              <span className="font-semibold">{t.analytics.thresholdWorldClass}</span>
            </div>
            <div className="p-3.5 rounded-lg bg-[#e8edf4] border border-slate-300 text-blue-900 leading-relaxed shadow-xs">
              <span className="font-semibold">{t.analytics.thresholdTypical}</span>
            </div>
            <div className="p-3.5 rounded-lg bg-red-100/70 border border-red-300 text-red-800 leading-relaxed shadow-xs">
              <span className="font-semibold">{t.analytics.thresholdLow}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Clear OEE Data Modal */}
      {isClearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div role="dialog" aria-modal="true" aria-label={t.analytics.confirmClearOeeTitle} className="bg-[#f4f6f9] border border-slate-300 rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 flex-shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900 tracking-tight">
                  {t.analytics.confirmClearOeeTitle}
                </h3>
                <p className="text-sm text-slate-600 font-sans leading-relaxed">
                  {t.analytics.confirmClearOeeDesc}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#e8edf4] border border-slate-300 text-sm text-slate-700 space-y-1.5 font-sans">
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'ข้อมูลที่จะล้าง' : 'Data to clear'}</span>
                <span className="font-semibold">{lang === 'th' ? 'ผลสรุป OEE ทุกสายการผลิต' : 'OEE summaries across all lines'}</span>
              </div>
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'จำนวนผลสรุปที่โหลดไว้' : 'Loaded summary records'}</span>
                <span className="font-semibold">{oeeData.length}</span>
              </div>
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'เปิดดูกราฟอีกครั้ง' : 'To restore chart data'}</span>
                <span className="text-blue-900 font-sans font-semibold">
                  {lang === 'th' ? 'คำนวณ OEE ใหม่' : 'Calculate OEE again'}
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
                onClick={handleConfirmClear}
                disabled={clearing}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-sans font-semibold shadow-sm transition-all cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{clearing ? (lang === 'th' ? 'กำลังล้าง...' : 'Clearing...') : t.analytics.btnConfirmClearOee}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
