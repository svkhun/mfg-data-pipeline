import React, { useState, useMemo } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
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
  LayoutGrid,
  Filter,
  Info,
  Layers,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import { HourlyOEE } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface OeeTrendChartProps {
  oeeData: HourlyOEE[];
  selectedLine: string;
}

// Muted colors identify machine types; solid and dashed lines identify production lines.
const SERIES_CONFIG: Record<string, { color: string; dash: string; label: string; shortLabel: string }> = {
  'LINE_01 | CNC_A':     { color: '#345b7e', dash: '0',   label: 'L1 CNC_A ',     shortLabel: 'L1 CNC_A' },
  'LINE_01 | CNC_B':     { color: '#52796f', dash: '0',   label: 'L1 CNC_B ',    shortLabel: 'L1 CNC_B' },
  'LINE_01 | ROBOT_ARM': { color: '#8a6945', dash: '0',   label: 'L1 Robot ', shortLabel: 'L1 Robot' },
  'LINE_02 | CNC_A':     { color: '#345b7e', dash: '4 4', label: 'L2 CNC_A ',   shortLabel: 'L2 CNC_A' },
  'LINE_02 | CNC_B':     { color: '#52796f', dash: '4 4', label: 'L2 CNC_B ',  shortLabel: 'L2 CNC_B' },
  'LINE_02 | ROBOT_ARM': { color: '#8a6945', dash: '4 4', label: 'L2 Robot ',    shortLabel: 'L2 Robot' },
  // Scoped machine keys when single line selected
  'CNC_A':               { color: '#345b7e', dash: '0',   label: 'CNC_A',              shortLabel: 'CNC_A' },
  'CNC_B':               { color: '#52796f', dash: '0',   label: 'CNC_B',              shortLabel: 'CNC_B' },
  'ROBOT_ARM':           { color: '#8a6945', dash: '0',   label: 'ROBOT_ARM',          shortLabel: 'Robot' },
};

const FALLBACK_PALETTE = ['#345b7e', '#52796f', '#8a6945', '#345b7e', '#52796f', '#8a6945', '#6b7280'];

export const OeeTrendChart: React.FC<OeeTrendChartProps> = ({
  oeeData,
  selectedLine,
}) => {
  const { t, lang } = useLanguage();
  const [activeMetric, setActiveMetric] = useState<'oee_pct' | 'availability_pct' | 'performance_pct' | 'quality_pct'>('oee_pct');
  const [chartType, setChartType] = useState<'line' | 'split' | 'bar' | 'matrix'>('line');
  const [machineTypeFilter, setMachineTypeFilter] = useState<string>('ALL');
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(new Set());
  const [soloSeries, setSoloSeries] = useState<string | null>(null);
  const [hoveredSeries, setHoveredSeries] = useState<string | null>(null);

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
      series: Array.from(seriesSet).sort(),
      rawFiltered: filtered,
      avgKey: avgLabel
    };
  }, [oeeData, selectedLine, machineTypeFilter, activeMetric, t.analytics.lineAverage]);

  // All individual series keys available for Solo selection
  const allAvailableSeries = useMemo(() => {
    const set = new Set<string>();
    oeeData.forEach((d) => {
      if (selectedLine !== 'ALL' && d.line_id !== selectedLine) return;
      if (machineTypeFilter !== 'ALL' && d.machine_id !== machineTypeFilter) return;
      const key = selectedLine === 'ALL' ? `${d.line_id} | ${d.machine_id}` : d.machine_id;
      set.add(key);
    });
    return Array.from(set).sort();
  }, [oeeData, selectedLine, machineTypeFilter]);

  // Data prepped for Split Multiples Grid (Zero overlapping!)
  const splitCardsData = useMemo(() => {
    const filtered = oeeData.filter((d) => {
      if (selectedLine !== 'ALL' && d.line_id !== selectedLine) return false;
      if (machineTypeFilter !== 'ALL' && d.machine_id !== machineTypeFilter) return false;
      return true;
    });

    const map: Record<string, {
      key: string;
      line_id: string;
      machine_id: string;
      points: Array<{ time: string; rawHour: string; value: number; raw: HourlyOEE }>;
    }> = {};

    filtered.forEach((d) => {
      const key = selectedLine === 'ALL' ? `${d.line_id} | ${d.machine_id}` : d.machine_id;
      const timeStr = d.hour_bucket.replace('T', ' ').slice(5, 16);
      if (!map[key]) {
        map[key] = {
          key,
          line_id: d.line_id,
          machine_id: d.machine_id,
          points: []
        };
      }
      map[key].points.push({
        time: timeStr,
        rawHour: d.hour_bucket,
        value: Number(d[activeMetric].toFixed(1)),
        raw: d
      });
    });

    return Object.values(map).map((card) => {
      const sortedPoints = card.points.sort((a, b) => new Date(a.rawHour).getTime() - new Date(b.rawHour).getTime());
      const values = sortedPoints.map(p => p.value);
      const latestVal = values.length > 0 ? values[values.length - 1] : 0;
      const firstVal = values.length > 0 ? values[0] : 0;
      const trendDelta = Number((latestVal - firstVal).toFixed(1));
      const avgVal = values.length > 0 ? Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)) : 0;
      const minVal = values.length > 0 ? Math.min(...values) : 0;
      const maxVal = values.length > 0 ? Math.max(...values) : 0;
      const conf = SERIES_CONFIG[card.key] || { color: '#345b7e', dash: '0', label: card.key, shortLabel: card.key };

      return {
        ...card,
        points: sortedPoints,
        latestVal,
        avgVal,
        minVal,
        maxVal,
        trendDelta,
        conf
      };
    }).sort((a, b) => a.key.localeCompare(b.key));
  }, [oeeData, selectedLine, machineTypeFilter, activeMetric]);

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
    if (val === undefined) return 'bg-[#eaedf2] text-slate-600';
    if (val >= 85) return 'bg-[#e2e9f2] border-slate-300 text-blue-900 font-semibold shadow-xs';
    if (val >= 60) return 'bg-[#e8edf4] border-slate-300 text-blue-800 font-semibold shadow-xs';
    return 'bg-red-100/80 border-red-300 text-red-700 font-semibold shadow-xs';
  };

  return (
    <div className="glass-panel rounded-lg p-5 sm:p-6 flex flex-col h-full">
      {/* Chart Header & Controls */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-start justify-between gap-4 mb-4">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-lg bg-[#e2e8f0] border border-slate-300 text-blue-900 shadow-xs">
            {chartType === 'split' ? <LayoutGrid className="w-5 h-5" /> : <TrendingUp className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900 tracking-tight">
                {t.analytics.chartTitle}
              </h3>
              <span className="text-sm font-sans px-2.5 py-0.5 rounded-full bg-[#dce3ec] text-blue-900 font-semibold border border-slate-300 shadow-xs">
                {metricTitles[activeMetric]}
              </span>
            </div>
            <p className="text-sm text-slate-500 font-sans">
              {t.analytics.chartSubtitle}
            </p>
          </div>
        </div>

        {/* View Mode & Metric Selectors (Unified Control Groups) */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Chart Type Toggle: Line | Split | Bar | Matrix */}
          <div className="chart-control-group">
            <button
              onClick={() => setChartType('line')}
              className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                chartType === 'line' ? 'bg-[#f4f6f9] text-slate-900 font-semibold border border-slate-300 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
              title={lang === 'th' ? 'ดูกราฟเส้นรวมทุกเครื่อง' : 'Combined Line View'}
            >
              <TrendingUp className="w-3.5 h-3.5 text-blue-800" />
              <span>{t.analytics.viewLine}</span>
            </button>
            <button
              onClick={() => setChartType('split')}
              className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                chartType === 'split' ? 'bg-[#f4f6f9] text-blue-900 font-semibold border border-slate-300 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
              title={lang === 'th' ? 'แยกกราฟรายเครื่อง ไม่ทับซ้อนกัน' : 'Split Grid View (Zero Overlap)'}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-blue-800" />
              <span>{t.analytics.viewSplit}</span>
            </button>
            <button
              onClick={() => setChartType('bar')}
              className={`px-3 py-1 rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                chartType === 'bar' ? 'bg-[#f4f6f9] text-slate-900 font-semibold border border-slate-300 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5 text-blue-700" />
              <span>{t.analytics.viewBar}</span>
            </button>
            <button
              onClick={() => setChartType('matrix')}
              className={`px-3 py-1 rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                chartType === 'matrix' ? 'bg-slate-50 text-slate-900 font-semibold border border-slate-200' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5 text-blue-700" />
              <span>{t.analytics.viewMatrix}</span>
            </button>
          </div>

          {/* Metric Selector (OEE, AVAIL, PERF, QUAL) */}
          <div className="chart-control-group">
            {(['oee_pct', 'availability_pct', 'performance_pct', 'quality_pct'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setActiveMetric(m)}
                aria-pressed={activeMetric === m}
                className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                  activeMetric === m
                    ? 'bg-slate-50 text-blue-700 font-semibold border border-slate-200 shadow-none'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m === 'oee_pct' ? 'OEE' : m === 'availability_pct' ? (lang === 'th' ? 'ความพร้อม (A)' : 'Availability (A)') : m === 'performance_pct' ? (lang === 'th' ? 'ประสิทธิภาพ (P)' : 'Performance (P)') : (lang === 'th' ? 'คุณภาพ (Q)' : 'Quality (Q)')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Machine Type Filter & Solo Isolation Bar */}
      <div className="flex flex-col gap-2.5 mb-3.5 pb-3 border-b border-slate-200 text-sm font-sans">
        {/* Row 1: Group Category Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500 flex items-center gap-1 text-sm">
            <Filter className="w-3 h-3 text-slate-500" />
            {t.analytics.isolateFilter}
          </span>
          {['ALL', 'CNC_A', 'CNC_B', 'ROBOT_ARM'].map((type) => (
            <button
              key={type}
              onClick={() => {
                setMachineTypeFilter(type);
                setSoloSeries(null);
              }}
              className={`px-2.5 py-0.5 rounded-full transition-all cursor-pointer ${
                machineTypeFilter === type
                  ? 'bg-slate-50 text-slate-900 font-semibold border border-slate-200'
                  : 'bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {type === 'ALL' && lang === 'th' ? 'ALL' : type}
            </button>
          ))}

          {hiddenSeries.size > 0 && (
            <button
              onClick={() => setHiddenSeries(new Set())}
              className="text-sm text-blue-700 hover:underline ml-auto font-medium cursor-pointer"
            >
              {t.analytics.showAllLines(hiddenSeries.size)}
            </button>
          )}
        </div>

        {/* Row 2: Solo Machine Isolation Chips (Click to view only that machine) */}
        {chartType !== 'matrix' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-sm">
            <span className="text-slate-600 flex items-center gap-1 mr-1">
              <Layers className="w-3 h-3 text-blue-700" />
              {t.analytics.isolateSoloMode}
            </span>

            {/* All Series Reset Button */}
            <button
              onClick={() => setSoloSeries(null)}
              className={`px-2.5 py-0.5 rounded-full transition-all cursor-pointer ${
                soloSeries === null
                  ? 'bg-slate-50 text-blue-700 font-semibold border border-slate-200 shadow-none'
                  : 'bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {lang === 'th' ? 'แสดงทั้งหมด (ALL)' : 'Show All'}
            </button>

            {/* Line Average Solo Button (Line/Bar mode) */}
            {chartType !== 'split' && (
              <button
                onClick={() => setSoloSeries(soloSeries === chartData.avgKey ? null : chartData.avgKey)}
                onMouseEnter={() => setHoveredSeries(chartData.avgKey)}
                onMouseLeave={() => setHoveredSeries(null)}
                className={`px-2.5 py-0.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                  soloSeries === chartData.avgKey
                    ? 'bg-slate-50 text-slate-900 font-semibold border border-slate-200 shadow-none'
                    : 'bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-white inline-block shadow-none" />
                <span>{chartData.avgKey}</span>
                {soloSeries === chartData.avgKey && <span className="text-sm opacity-75">✕</span>}
              </button>
            )}

            {/* Dedicated Machine Chips with Color Beacons */}
            {allAvailableSeries.map((seriesKey) => {
              const conf = SERIES_CONFIG[seriesKey] || { color: '#345b7e', label: seriesKey, shortLabel: seriesKey };
              const isSolo = soloSeries === seriesKey;

              return (
                <button
                  key={seriesKey}
                  onClick={() => setSoloSeries(isSolo ? null : seriesKey)}
                  onMouseEnter={() => setHoveredSeries(seriesKey)}
                  onMouseLeave={() => setHoveredSeries(null)}
                  className={`px-2.5 py-0.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer ${
                    isSolo
                      ? 'text-slate-900 font-semibold shadow-none border'
                      : 'bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200'
                  }`}
                  style={{
                    borderColor: isSolo ? conf.color : undefined,
                    backgroundColor: isSolo ? `${conf.color}0d` : undefined,
                  }}
                  title={lang === 'th' ? `คลิกเพื่อดูเฉพาะ ${seriesKey}` : `Click to solo ${seriesKey}`}
                >
                  <span className="w-2 h-2 rounded-full inline-block shadow-none" style={{ backgroundColor: conf.color }} />
                  <span>{conf.shortLabel || seriesKey}</span>
                  {isSolo && <span className="text-sm ml-0.5 font-semibold">✕</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Informative Hint when only 1 timestamp bucket exists */}
      {chartType === 'line' && chartData.data.length === 1 && (
        <div className="mb-3 px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-blue-700 text-sm font-sans flex flex-col sm:flex-row sm:items-center justify-between gap-2 ">
          <div className="flex items-center gap-2.5">
            <Info className="w-4 h-4 text-blue-700 flex-shrink-0" />
            <span>
              {lang === 'th'
                ? 'ระบบมีข้อมูล OEE สรุปผลเพียง 1 ชั่วโมง จึงแสดงผลเป็นจุดเดี่ยว (Data Dots) เนื่องจากกราฟเส้นต้องใช้ 2 จุดเวลาขึ้นไปเพื่อเชื่อมโยงเส้น'
                : 'Only 1 hourly OEE bucket available, showing single point markers. Line charts require 2+ hours to connect lines.'}
            </span>
          </div>
          <button
            onClick={() => setChartType('bar')}
            className="px-3 py-1 rounded-lg bg-slate-50 hover:bg-slate-50 border border-slate-200 text-blue-700 text-sm font-semibold transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            {lang === 'th' ? 'ดูกราฟแท่ง (Bar View) →' : 'Switch to Bar →'}
          </button>
        </div>
      )}

      {/* Main Display Area */}
      <div className={chartType === 'split' ? 'w-full' : 'w-full h-[380px] sm:h-[420px] relative'}>
        {chartData.data.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-600 text-sm font-sans py-16">
            <div className="w-12 h-12 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center mb-3 text-slate-500">
              <BarChart2 className="w-6 h-6 opacity-70" />
            </div>
            <p className="font-semibold text-slate-800 text-sm">{t.analytics.noData}</p>
            <p className="text-sm text-slate-600 mt-1">{t.analytics.noDataSub}</p>
          </div>
        ) : chartType === 'split' ? (
          /* ========================================================================= */
          /* ⊞ SPLIT MULTIPLES GRID VIEW (Each machine gets its own independent card)   */
          /* ========================================================================= */
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {splitCardsData
              .filter(card => !soloSeries || soloSeries === card.key)
              .map((card) => {
                const isAboveTarget = card.latestVal >= 85;
                const isMidTarget = card.latestVal >= 60;
                const badgeColor = isAboveTarget
                  ? 'bg-slate-50 border-slate-200 text-blue-700'
                  : isMidTarget
                    ? 'bg-slate-50 border-slate-200 text-blue-700'
                    : 'bg-red-50 border-red-500/30 text-red-700';

                const gradId = `grad-${card.key.replace(/[^a-zA-Z0-9]/g, '_')}`;

                return (
                  <div
                    key={card.key}
                    className="glass-card rounded-lg p-4 border border-slate-300 bg-[#edf1f6] hover:border-slate-400 transition-all shadow-xs hover:shadow-md flex flex-col justify-between group"
                  >
                    {/* Card Header */}
                    <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-slate-300/80">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block shadow-xs"
                          style={{ backgroundColor: card.conf.color, color: card.conf.color }}
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-sm text-slate-900 tracking-wide">
                              {card.machine_id}
                            </span>
                            <span className="text-sm font-sans px-1.5 py-0.5 rounded bg-[#e2e8f0] text-slate-700 border border-slate-300">
                              {card.line_id}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-sans text-slate-600">{t.analytics.cardLatest}:</span>
                        <span className={`text-sm font-sans font-semibold px-2 py-0.5 rounded-lg border ${badgeColor}`}>
                          {card.latestVal.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    {/* Quick Stats Strip */}
                    <div className="grid grid-cols-3 gap-1.5 mb-2 px-2 py-1.5 rounded-lg bg-[#e2e8f0] border border-slate-300/80 text-sm font-sans text-slate-600 shadow-xs">
                      <div>
                        <span className="text-slate-500 text-sm block">{t.analytics.cardAvg}</span>
                        <span className="font-semibold text-slate-800">{card.avgVal.toFixed(1)}%</span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-sm block">{t.analytics.cardMin} / {t.analytics.cardMax}</span>
                        <span className="font-semibold text-slate-700">{card.minVal.toFixed(0)}% - {card.maxVal.toFixed(0)}%</span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 text-sm block">Trend</span>
                        <span className={`font-semibold flex items-center justify-end gap-0.5 ${card.trendDelta >= 0 ? 'text-blue-900' : 'text-rose-700'}`}>
                          {card.trendDelta >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          {card.trendDelta >= 0 ? `+${card.trendDelta}` : card.trendDelta}%
                        </span>
                      </div>
                    </div>

                    {/* Dedicated Mini AreaChart (Zero Overlapping!) */}
                    <div className="w-full h-[145px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={card.points} margin={{ top: 8, right: 6, left: -24, bottom: 0 }}>
                          <defs>
                            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={card.conf.color} stopOpacity={0.15} />
                              <stop offset="95%" stopColor={card.conf.color} stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="2 2" stroke="#cbd5e1" strokeOpacity={0.3} vertical={false} />
                          <XAxis dataKey="time" stroke="#64748b" fontSize={12} tickLine={false} />
                          <YAxis domain={[0, 100]} stroke="#64748b" fontSize={12} tickFormatter={(v) => `${v}%`} tickLine={false} />
                          <ReferenceLine y={85} stroke="#1e3a8a" strokeDasharray="3 3" strokeOpacity={0.6} />
                          <Tooltip
                            content={({ active, payload, label }) => {
                              if (!active || !payload || !payload.length) return null;
                              const pt = payload[0];
                              return (
                                <div className="bg-[#f4f6f9] border border-slate-300 rounded-lg p-2.5 shadow-xl text-sm font-sans text-slate-800">
                                  <p className="text-slate-600 text-sm">{label}</p>
                                  <p className="font-semibold text-slate-900 flex items-center gap-1.5 mt-0.5">
                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: card.conf.color }} />
                                    <span>{metricTitles[activeMetric]}: {Number(pt.value).toFixed(1)}%</span>
                                  </p>
                                </div>
                              );
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="value"
                            stroke={card.conf.color}
                            strokeWidth={2.2}
                            fill={`url(#${gradId})`}
                            dot={{ r: 2.5, fill: card.conf.color, strokeWidth: 1 }}
                            activeDot={{ r: 5, fill: '#ffffff', stroke: card.conf.color }}
                            isAnimationActive={false}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                );
              })}
          </div>
        ) : chartType === 'matrix' && matrixData ? (
          /* ========================================================================= */
          /* ▦ MATRIX HEATMAP VIEW                                                     */
          /* ========================================================================= */
          <div className="overflow-x-auto border border-slate-200 rounded-lg p-3 bg-slate-50">
            <table className="w-full text-center border-collapse text-sm font-sans">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 text-sm">
                  <th className="py-2.5 px-3 text-left">{lang === 'th' ? 'เครื่องจักร' : 'Machine'}</th>
                  {matrixData.hours.map((h) => (
                    <th key={h} className="py-2 px-2 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {matrixData.machines.map((machine) => (
                  <tr key={machine} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 text-left font-semibold text-slate-900 whitespace-nowrap">
                      {machine}
                    </td>
                    {matrixData.hours.map((h) => {
                      const val = matrixData.lookup[machine]?.[h];
                      return (
                        <td key={h} className="py-1 px-1">
                          <div className={`py-1 px-1.5 rounded-lg border text-sm transition-transform  ${getCellColor(val)}`}>
                            {val !== undefined ? `${val.toFixed(1)}%` : '—'}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex items-center justify-end gap-3 text-sm font-sans text-slate-600">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-blue-700 inline-block" /> ≥ 85% (World Class)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-blue-700 inline-block" /> 60 - 84% (Typical)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded bg-red-500 inline-block" /> &lt; 60% (Low)
              </span>
            </div>
          </div>
        ) : chartType === 'bar' ? (
          /* ========================================================================= */
          /* 📊 GROUPED BAR VIEW (With Solo & Hover Dimming)                           */
          /* ========================================================================= */
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.data} margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.4} vertical={false} />
              <XAxis dataKey="time" stroke="#64748b" fontSize={12} tickLine={false} />
              <YAxis domain={[0, 100]} stroke="#64748b" fontSize={12} tickFormatter={(val) => `${val}%`} tickLine={false} />
              <ReferenceLine y={85} stroke="#1e3a8a" strokeDasharray="4 4" label={{ value: t.analytics.target85Line, fill: '#1e3a8a', fontSize: 12, position: 'insideTopRight' }} />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload || !payload.length) return null;
                  return (
                    <div className="bg-[#f4f6f9] border border-slate-300 rounded-xl p-3 shadow-xl text-sm font-sans text-slate-800">
                      <p className="font-semibold text-slate-900 border-b border-slate-300 pb-1 mb-2">{label}</p>
                      <div className="space-y-1">
                        {payload.map((item: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5" style={{ color: item.color }}>
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                              {item.name}:
                            </span>
                            <span className="font-semibold text-slate-900">{Number(item.value).toFixed(1)}%</span>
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
              {chartData.series
                .filter(s => (!soloSeries || soloSeries === s) && !hiddenSeries.has(s))
                .map((seriesKey, idx) => {
                  const conf = SERIES_CONFIG[seriesKey] || { color: FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length] };
                  const isHovered = hoveredSeries === seriesKey;
                  const isDimmed = hoveredSeries !== null && !isHovered;

                  return (
                    <Bar
                      key={seriesKey}
                      dataKey={seriesKey}
                      name={seriesKey}
                      fill={conf.color}
                      fillOpacity={isDimmed ? 0.15 : 1.0}
                      radius={[3, 3, 0, 0]}
                    />
                  );
                })}
            </BarChart>
          </ResponsiveContainer>
        ) : (
          /* ========================================================================= */
          /* 📈 CLEAN LINE VIEW (With Solo Focus & Hover Dimming)                      */
          /* ========================================================================= */
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData.data} margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#cbd5e1" strokeOpacity={0.4} vertical={false} />
              <XAxis dataKey="time" stroke="#64748b" fontSize={12} tickLine={false} />
              <YAxis domain={[0, 100]} stroke="#64748b" fontSize={12} tickFormatter={(val) => `${val}%`} tickLine={false} />

              <ReferenceLine
                y={85}
                stroke="#1e3a8a"
                strokeDasharray="4 4"
                label={{
                  value: t.analytics.target85Line,
                  fill: '#1e3a8a',
                  fontSize: 12,
                  position: 'insideTopRight'
                }}
              />

              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload || !payload.length) return null;
                  return (
                    <div className="bg-[#f4f6f9] border border-slate-300 rounded-xl p-3 shadow-xl text-sm font-sans text-slate-800">
                      <p className="font-semibold text-slate-900 border-b border-slate-300 pb-1.5 mb-2">
                        {label}
                      </p>
                      <div className="space-y-1.5">
                        {payload.map((item: any, idx: number) => {
                          const isAvg = item.name === chartData.avgKey;
                          return (
                            <div key={idx} className={`flex items-center justify-between gap-4 ${isAvg ? 'pt-1 border-t border-slate-200 font-semibold' : ''}`}>
                              <span className="flex items-center gap-1.5" style={{ color: item.color }}>
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                                {item.name}:
                              </span>
                              <span className="font-semibold text-slate-900">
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

              {/* Average line remains visible on white surfaces. */}
              {(!soloSeries || soloSeries === chartData.avgKey) && !hiddenSeries.has(chartData.avgKey) && (
                <Line
                  type="monotone"
                  dataKey={chartData.avgKey}
                  name={chartData.avgKey}
                  stroke="#1e3a8a"
                  strokeWidth={hoveredSeries === chartData.avgKey ? 3.8 : 2.5}
                  strokeOpacity={hoveredSeries && hoveredSeries !== chartData.avgKey ? 0.15 : 1.0}
                  dot={{ r: 3.5, strokeWidth: 1.5, fill: '#ffffff' }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              )}

              {/* Individual Machine Series */}
              {chartData.series
                .filter(s => (!soloSeries || soloSeries === s) && !hiddenSeries.has(s))
                .map((seriesKey, idx) => {
                  const conf = SERIES_CONFIG[seriesKey] || {
                    color: FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length],
                    dash: '0'
                  };
                  const isHovered = hoveredSeries === seriesKey;
                  const isDimmed = hoveredSeries !== null && !isHovered;

                  return (
                    <Line
                      key={seriesKey}
                      type="monotone"
                      dataKey={seriesKey}
                      name={seriesKey}
                      stroke={conf.color}
                      strokeDasharray={conf.dash}
                      strokeWidth={isHovered ? 3.8 : 2}
                      strokeOpacity={isDimmed ? 0.15 : 1.0}
                      dot={{ r: 3, strokeWidth: 1, fill: conf.color }}
                      activeDot={{ r: 6 }}
                      isAnimationActive={false}
                    />
                  );
                })}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Footer Notes */}
      <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm font-sans text-slate-500 border-t border-slate-200 pt-2.5">
        <span>
          {chartType === 'split'
            ? t.analytics.viewSplitDesc
            : lang === 'th'
              ? '💡 คลิกปุ่มเครื่องจักรด้านบนเพื่อดูเดี่ยว (Solo) หรือคลิก Legend เพื่อซ่อน/แสดง'
              : '💡 Click machine chips to Solo isolate or click Legend items to toggle'}
        </span>
        <span className="text-blue-700 font-medium">{t.home.oeeBenchmarkNotice}</span>
      </div>
    </div>
  );
};
