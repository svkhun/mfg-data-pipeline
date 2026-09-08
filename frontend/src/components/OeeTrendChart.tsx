import React, { useState, useMemo } from 'react';
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  ReferenceLine 
} from 'recharts';
import { 
  TrendingUp, 
  BarChart2, 
  Grid3X3, 
  Filter 
} from 'lucide-react';
import { HourlyOEE } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface OeeTrendChartProps {
  oeeData: HourlyOEE[];
  selectedLine: string;
}

// Distinct, high-contrast industrial neon palette for dark theme
const SERIES_CONFIG: Record<string, { color: string; dash: string; label: string }> = {
  'LINE_01 | CNC_A':     { color: '#38bdf8', dash: '0',   label: 'L1 CNC_A (Sky)' },
  'LINE_01 | CNC_B':     { color: '#f472b6', dash: '0',   label: 'L1 CNC_B (Pink)' },
  'LINE_01 | ROBOT_ARM': { color: '#34d399', dash: '0',   label: 'L1 Robot (Emerald)' },
  'LINE_02 | CNC_A':     { color: '#fbbf24', dash: '4 4', label: 'L2 CNC_A (Amber Dash)' },
  'LINE_02 | CNC_B':     { color: '#c084fc', dash: '4 4', label: 'L2 CNC_B (Purple Dash)' },
  'LINE_02 | ROBOT_ARM': { color: '#22d3ee', dash: '4 4', label: 'L2 Robot (Cyan Dash)' },
  // Scoped machine keys when single line selected
  'CNC_A':               { color: '#38bdf8', dash: '0',   label: 'CNC_A' },
  'CNC_B':               { color: '#f472b6', dash: '0',   label: 'CNC_B' },
  'ROBOT_ARM':           { color: '#34d399', dash: '0',   label: 'ROBOT_ARM' },
};

const FALLBACK_PALETTE = ['#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#c084fc', '#22d3ee', '#818cf8'];

export const OeeTrendChart: React.FC<OeeTrendChartProps> = ({
  oeeData,
  selectedLine,
}) => {
  const { t, lang } = useLanguage();
  const [activeMetric, setActiveMetric] = useState<'oee_pct' | 'availability_pct' | 'performance_pct' | 'quality_pct'>('oee_pct');
  const [chartType, setChartType] = useState<'line' | 'bar' | 'matrix'>('line');
  const [machineTypeFilter, setMachineTypeFilter] = useState<string>('ALL');
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(new Set());

  // Toggle single series visibility
  const toggleSeries = (key: string) => {
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Filter and pivot data for Recharts
  const chartData = useMemo(() => {
    const filtered = oeeData.filter((d) => {
      if (selectedLine !== 'ALL' && d.line_id !== selectedLine) return false;
      if (machineTypeFilter !== 'ALL' && d.machine_id !== machineTypeFilter) return false;
      return true;
    });

    const bucketsMap: Record<string, any> = {};
    const seriesSet = new Set<string>();

    filtered.forEach((d) => {
      const timeStr = d.hour_bucket.replace('T', ' ').slice(5, 16);
      if (!bucketsMap[timeStr]) {
        bucketsMap[timeStr] = {
          time: timeStr,
          rawHour: d.hour_bucket,
          totalMetric: 0,
          count: 0,
        };
      }

      const key = selectedLine === 'ALL' ? `${d.line_id} | ${d.machine_id}` : d.machine_id;
      seriesSet.add(key);

      const val = d[activeMetric];
      bucketsMap[timeStr][key] = val;
      bucketsMap[timeStr].totalMetric += val;
      bucketsMap[timeStr].count += 1;

      bucketsMap[timeStr][`${key}_raw`] = d;
    });

    const avgLabel = t.analytics.lineAverage;
    const result = Object.values(bucketsMap)
      .sort((a, b) => new Date(a.rawHour).getTime() - new Date(b.rawHour).getTime())
      .map((item) => {
        const avg = item.count > 0 ? Number((item.totalMetric / item.count).toFixed(1)) : 0;
        return {
          ...item,
          [avgLabel]: avg,
        };
      });

    return {
      data: result,
      series: Array.from(seriesSet),
      rawFiltered: filtered,
      avgKey: avgLabel
    };
  }, [oeeData, selectedLine, machineTypeFilter, activeMetric, t.analytics.lineAverage]);

  const metricTitles = {
    oee_pct: t.analytics.metricOee,
    availability_pct: t.analytics.metricAvailability,
    performance_pct: t.analytics.metricPerformance,
    quality_pct: t.analytics.metricQuality,
  };

  // Matrix View Calculations
  const matrixData = useMemo(() => {
    if (chartType !== 'matrix') return null;

    const hours = Array.from(new Set(chartData.rawFiltered.map(d => d.hour_bucket.replace('T', ' ').slice(5, 16))))
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

    const machines = Array.from(new Set(chartData.rawFiltered.map(d => selectedLine === 'ALL' ? `${d.line_id} | ${d.machine_id}` : d.machine_id)));

    const lookup: Record<string, Record<string, number>> = {};
    chartData.rawFiltered.forEach(d => {
      const key = selectedLine === 'ALL' ? `${d.line_id} | ${d.machine_id}` : d.machine_id;
      const h = d.hour_bucket.replace('T', ' ').slice(5, 16);
      if (!lookup[key]) lookup[key] = {};
      lookup[key][h] = d[activeMetric];
    });

    return { hours, machines, lookup };
  }, [chartData.rawFiltered, chartType, selectedLine, activeMetric]);

  const getCellColor = (val: number | undefined) => {
    if (val === undefined) return 'bg-white/[0.02] text-slate-600';
    if (val >= 85) return 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.15)] font-bold';
    if (val >= 60) return 'bg-amber-950/60 border-amber-500/30 text-amber-300 font-semibold';
    return 'bg-red-950/60 border-red-500/40 text-red-300 font-bold';
  };

  return (
    <div className="glass-panel rounded-2xl p-5 sm:p-6 flex flex-col h-full shadow-xl">
      {/* Chart Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-400">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-white tracking-tight">
                {t.analytics.chartTitle}
              </h3>
              <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                {metricTitles[activeMetric]}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono">
              {t.analytics.chartSubtitle}
            </p>
          </div>
        </div>

        {/* View Mode & Metric Selectors (Unified Control Groups) */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Chart Type Toggle */}
          <div className="flex items-center bg-white/[0.04] p-0.5 rounded-full border border-white/10 text-xs font-mono h-8">
            <button
              onClick={() => setChartType('line')}
              className={`px-3 py-1 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                chartType === 'line' ? 'bg-white/15 text-white font-bold border border-white/20' : 'text-slate-400 hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 text-purple-400" />
              <span>{t.analytics.viewLine}</span>
            </button>
            <button
              onClick={() => setChartType('bar')}
              className={`px-3 py-1 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                chartType === 'bar' ? 'bg-white/15 text-white font-bold border border-white/20' : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5 text-purple-400" />
              <span>{t.analytics.viewBar}</span>
            </button>
            <button
              onClick={() => setChartType('matrix')}
              className={`px-3 py-1 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                chartType === 'matrix' ? 'bg-white/15 text-white font-bold border border-white/20' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5 text-purple-400" />
              <span>{t.analytics.viewMatrix}</span>
            </button>
          </div>

          {/* Metric Selector (OEE, AVAIL, PERF, QUAL) */}
          <div className="flex items-center bg-white/[0.04] p-0.5 rounded-full border border-white/10 text-xs font-mono h-8">
            {(['oee_pct', 'availability_pct', 'performance_pct', 'quality_pct'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setActiveMetric(m)}
                className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                  activeMetric === m
                    ? 'bg-emerald-500/25 text-emerald-300 font-bold border border-emerald-500/40 shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {m === 'oee_pct' ? 'OEE' : m === 'availability_pct' ? 'A' : m === 'performance_pct' ? 'P' : 'Q'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Machine Type Filter Chips */}
      <div className="flex flex-wrap items-center gap-2 mb-3.5 pb-2.5 border-b border-white/[0.06] text-xs font-mono">
        <span className="text-slate-500 flex items-center gap-1 text-[11px]">
          <Filter className="w-3 h-3 text-slate-500" />
          {t.analytics.isolateFilter}
        </span>
        {['ALL', 'CNC_A', 'CNC_B', 'ROBOT_ARM'].map((type) => (
          <button
            key={type}
            onClick={() => setMachineTypeFilter(type)}
            className={`px-2.5 py-0.5 rounded-full transition-all cursor-pointer ${
              machineTypeFilter === type
                ? 'bg-white/15 text-white font-bold border border-white/20'
                : 'bg-white/[0.02] text-slate-400 hover:text-white border border-white/[0.06]'
            }`}
          >
            {type === 'ALL' && lang === 'th' ? 'ALL' : type}
          </button>
        ))}

        {hiddenSeries.size > 0 && (
          <button
            onClick={() => setHiddenSeries(new Set())}
            className="text-[11px] text-purple-400 hover:underline ml-auto font-medium cursor-pointer"
          >
            {t.analytics.showAllLines(hiddenSeries.size)}
          </button>
        )}
      </div>

      {/* Main Display Area */}
      <div className="flex-1 w-full min-h-[320px]">
        {chartData.data.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs font-mono py-16">
            <BarChart2 className="w-8 h-8 mb-2 opacity-40" />
            <p>{t.analytics.noData}</p>
            <p className="text-[11px] text-slate-600 mt-1">{t.analytics.noDataSub}</p>
          </div>
        ) : chartType === 'matrix' && matrixData ? (
          /* Matrix Heatmap View */
          <div className="overflow-x-auto border border-white/[0.08] rounded-xl p-3 bg-black/40">
            <table className="w-full text-center border-collapse text-xs font-mono">
              <thead>
                <tr className="border-b border-white/[0.08] text-slate-400 text-[11px]">
                  <th className="py-2.5 px-3 text-left">{lang === 'th' ? 'เครื่องจักร' : 'Machine'}</th>
                  {matrixData.hours.map((h) => (
                    <th key={h} className="py-2 px-2 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {matrixData.machines.map((machine) => (
                  <tr key={machine} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 text-left font-bold text-white whitespace-nowrap">
                      {machine}
                    </td>
                    {matrixData.hours.map((h) => {
                      const val = matrixData.lookup[machine]?.[h];
                      return (
                        <td key={h} className="py-1 px-1">
                          <div className={`py-1 px-1.5 rounded-lg border text-[11px] transition-transform hover:scale-105 ${getCellColor(val)}`}>
                            {val !== undefined ? `${val.toFixed(1)}%` : '—'}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex items-center justify-end gap-3 text-[10px] font-mono text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" /> ≥ 85% (World Class)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-amber-500 inline-block" /> 60 - 84% (Typical)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-red-500 inline-block" /> &lt; 60% (Low)
              </span>
            </div>
          </div>
        ) : chartType === 'bar' ? (
          /* Grouped Bar View */
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.data} margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" strokeOpacity={0.4} vertical={false} />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickFormatter={(val) => `${val}%`} tickLine={false} />
              <ReferenceLine y={85} stroke="#10b981" strokeDasharray="4 4" label={{ value: t.analytics.target85Line, fill: '#10b981', fontSize: 10, position: 'insideTopRight' }} />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload || !payload.length) return null;
                  return (
                    <div className="bg-[#0c121e]/95 border border-white/15 rounded-xl p-3 shadow-2xl text-xs font-mono text-slate-200">
                      <p className="font-bold text-white border-b border-white/10 pb-1 mb-2">{label}</p>
                      <div className="space-y-1">
                        {payload.map((item: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5" style={{ color: item.color }}>
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                              {item.name}:
                            </span>
                            <span className="font-bold text-white">{Number(item.value).toFixed(1)}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }}
              />
              <Legend
                verticalAlign="bottom"
                height={36}
                wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', cursor: 'pointer' }}
                onClick={(e) => toggleSeries(String(e.dataKey))}
              />
              {chartData.series.filter(s => !hiddenSeries.has(s)).map((seriesKey, idx) => {
                const conf = SERIES_CONFIG[seriesKey] || { color: FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length] };
                return (
                  <Bar
                    key={seriesKey}
                    dataKey={seriesKey}
                    name={seriesKey}
                    fill={conf.color}
                    radius={[3, 3, 0, 0]}
                  />
                );
              })}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          /* Clean Linear Trend Line View */
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData.data} margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" strokeOpacity={0.4} vertical={false} />
              <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
              <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickFormatter={(val) => `${val}%`} tickLine={false} />
              
              <ReferenceLine 
                y={85} 
                stroke="#10b981" 
                strokeDasharray="4 4" 
                label={{ 
                  value: t.analytics.target85Line, 
                  fill: '#10b981', 
                  fontSize: 10, 
                  position: 'insideTopRight' 
                }} 
              />

              <Tooltip 
                content={({ active, payload, label }) => {
                  if (!active || !payload || !payload.length) return null;
                  return (
                    <div className="bg-[#0c121e]/95 border border-white/15 rounded-xl p-3 shadow-2xl text-xs font-mono text-slate-200">
                      <p className="font-bold text-white border-b border-white/10 pb-1.5 mb-2">
                        {label}
                      </p>
                      <div className="space-y-1.5">
                        {payload.map((item: any, idx: number) => {
                          const isAvg = item.name === chartData.avgKey;
                          return (
                            <div key={idx} className={`flex items-center justify-between gap-4 ${isAvg ? 'pt-1 border-t border-white/10 font-bold' : ''}`}>
                              <span className="flex items-center gap-1.5" style={{ color: item.color }}>
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                                {item.name}:
                              </span>
                              <span className="font-bold text-white">
                                {Number(item.value).toFixed(1)}%
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }} 
              />
              
              <Legend 
                verticalAlign="bottom" 
                height={36} 
                wrapperStyle={{ fontSize: '11px', fontFamily: 'JetBrains Mono', cursor: 'pointer' }}
                onClick={(e) => toggleSeries(String(e.dataKey))}
              />

              {/* Line Average (Bold White Line) */}
              {!hiddenSeries.has(chartData.avgKey) && (
                <Line
                  type="linear"
                  dataKey={chartData.avgKey}
                  name={chartData.avgKey}
                  stroke="#ffffff"
                  strokeWidth={2.5}
                  dot={{ r: 3, strokeWidth: 1, fill: '#ffffff' }}
                  isAnimationActive={false}
                />
              )}

              {/* Individual Machine Series */}
              {chartData.series.filter(s => !hiddenSeries.has(s)).map((seriesKey, idx) => {
                const conf = SERIES_CONFIG[seriesKey] || { 
                  color: FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length], 
                  dash: '0' 
                };

                return (
                  <Line
                    key={seriesKey}
                    type="linear"
                    dataKey={seriesKey}
                    name={seriesKey}
                    stroke={conf.color}
                    strokeDasharray={conf.dash}
                    strokeWidth={2}
                    dot={{ r: 2.5, strokeWidth: 1, fill: conf.color }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                );
              })}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Footer Notes */}
      <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-slate-500 border-t border-white/[0.06] pt-2">
        <span>{lang === 'th' ? 'คลิกที่ชื่อใน Legend เพื่อสลับการแสดงผล' : 'Click legend items to toggle series'}</span>
        <span className="text-emerald-400 font-medium">{t.home.oeeBenchmarkNotice}</span>
      </div>
    </div>
  );
};
