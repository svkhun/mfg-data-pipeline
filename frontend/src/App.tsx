import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Delivery, StreamConnection } from './components/StreamActivity';
import { SimulationRun } from './components/SimulationPanel';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { MonitorPage } from './pages/MonitorPage';
import { OperationsPage } from './pages/OperationsPage';
import { MachineHealth, TelemetryEvent, HourlyOEE, KPISummary } from './types';
import { audioAlert } from './utils/audioAlert';
import { LanguageProvider, useLanguage } from './context/LanguageContext';

const AnalyticsPage = React.lazy(() => import('./pages/AnalyticsPage').then(m => ({ default: m.AnalyticsPage })));
const HIGHLIGHT_MS = 8000;

function mergeEvents(current: TelemetryEvent[], incoming: TelemetryEvent[]) {
  const byId = new Map(current.map(event => [event.event_id, event]));
  for (const event of incoming) byId.set(event.event_id, event);
  return [...byId.values()].sort((a, b) => b.event_id - a.event_id).slice(0, 100);
}

const AppContent: React.FC = () => {
  const { lang } = useLanguage();
  const { pathname, hash } = useLocation();
  const [apiStatus, setApiStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [machines, setMachines] = useState<MachineHealth[]>([]);
  const [events, setEvents] = useState<TelemetryEvent[]>([]);
  const [lastDelivery, setLastDelivery] = useState<Delivery | null>(null);
  const [arrivals, setArrivals] = useState<{ at: number; events: TelemetryEvent[] }[]>([]);
  const oldestArrival = arrivals[0]?.at;
  useEffect(() => {
    if (oldestArrival === undefined) return;
    const timer = window.setTimeout(() => {
      const cutoff = Date.now() - HIGHLIGHT_MS;
      setArrivals(batches => batches.filter(batch => batch.at > cutoff));
    }, Math.max(0, oldestArrival + HIGHLIGHT_MS - Date.now()));
    return () => window.clearTimeout(timer);
  }, [oldestArrival]);
  const freshEvents = useMemo(() => arrivals.flatMap(batch => batch.events), [arrivals]);
  const newEventIds = useMemo(() => new Set(freshEvents.map(e => e.event_id)), [freshEvents]);
  const activeUpdateKeys = useMemo(() => new Set(freshEvents.map(e => `${e.line_id}_${e.machine_id}`)), [freshEvents]);
  const [hoveredMachine, setHoveredMachine] = useState<string | null>(null);

  const [oeeData, setOeeData] = useState<HourlyOEE[]>([]);
  const [kpi, setKpi] = useState<KPISummary | null>(null);

  const [connection, setConnection] = useState<StreamConnection>('connecting');
  const [simulation, setSimulation] = useState<SimulationRun>({ state: 'idle' });
  const [etlRunning, setEtlRunning] = useState(false);
  const simulationInFlight = useRef(false);
  const [selectedLine, setSelectedLine] = useState<string>('ALL');
  const [selectedMachineFilter, setSelectedMachineFilter] = useState<string | null>(null);
  const lineRef = useRef(selectedLine);
  const requestId = useRef(0);
  const feedRevision = useRef(0);

  const [isAlertDismissed, setIsAlertDismissed] = useState<boolean>(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Fetch all data (respecting selectedLine filter)
  const fetchAllData = useCallback(async () => {
    const id = ++requestId.current;
    const revision = feedRevision.current;
    const activeLine = lineRef.current;
    const lineParam = activeLine !== 'ALL' ? `?line_id=${activeLine}` : '';
    const telemetryLineParam = activeLine !== 'ALL' ? `&line_id=${activeLine}` : '';

    try {
      const [mRes, eRes, oRes, kRes] = await Promise.all([
        fetch(`/api/machines/status${lineParam}`),
        fetch(`/api/telemetry/recent?limit=50${telemetryLineParam}`),
        fetch('/api/oee/hourly'),
        fetch(`/api/kpi/summary${lineParam}`)
      ]);

      if (![mRes, eRes, oRes, kRes].every(res => res.ok)) throw new Error('Dashboard API unavailable');

      const [machines, recent, hourly, summary] = await Promise.all([mRes.json(), eRes.json(), oRes.json(), kRes.json()]);
      if (id !== requestId.current) return;
      setMachines(machines);
      const receivedDuringFetch = revision !== feedRevision.current;
      setEvents(prev => receivedDuringFetch ? mergeEvents(prev, recent) : recent);
      setOeeData(hourly);
      setKpi(summary);
      setApiStatus('ready');
    } catch (err) {
      if (id !== requestId.current) return;
      setApiStatus('error');
      console.warn("Error fetching dashboard data:", err);
    }
  }, []);

  const resetFeed = useCallback(() => {
    ++feedRevision.current;
    setEvents([]);
    setArrivals([]);
    setLastDelivery(null);
  }, []);

  const simulate = async () => {
    if (simulationInFlight.current || etlRunning) return;
    simulationInFlight.current = true;
    setSimulation({ state: 'running', started: Date.now() });
    try {
      const res = await fetch('/api/demo/seed-history?hours=8', { method: 'POST' });
      if (!res.ok) throw new Error();
      const result = await res.json();
      const rows = result.etl_summary?.rows_affected;
      if (!Number.isInteger(result.events_generated) || !Number.isInteger(rows)) throw new Error();
      setSimulation({ state: 'done', completed: Date.now(), events: result.events_generated, rows });
      audioAlert.playAlarm('success');
    } catch {
      setSimulation({ state: 'error' });
    } finally {
      simulationInFlight.current = false;
      void fetchAllData();
    }
  };

  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  // When line filter changes, refresh scoped data immediately
  const handleSelectLine = (line: string) => {
    lineRef.current = line;
    setSelectedLine(line);
    setSelectedMachineFilter(null);
    resetFeed();
    setMachines([]);
    setKpi(null);
    setApiStatus('loading');
    void fetchAllData();
  };

  const openFeed = () => {
    setSelectedMachineFilter(null);
    if (pathname === '/monitor' && hash === '#events') {
      document.getElementById('events')?.scrollIntoView({ block: 'start' });
    }
  };

  // Clear simulated telemetry feed and reset sequence to #1
  const handleClearTelemetry = async () => {
    try {
      const res = await fetch('/api/telemetry', { method: 'DELETE' });
      if (res.ok) {
        resetFeed();
        audioAlert.playAlarm('success');
        fetchAllData();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Clear aggregated OEE Data Mart
  const handleClearOee = async () => {
    try {
      const res = await fetch('/api/oee', { method: 'DELETE' });
      if (res.ok) {
        setOeeData([]);
        audioAlert.playAlarm('success');
        fetchAllData();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // WebSocket Connection Management
  useEffect(() => {
    fetchAllData();

    let isMounted = true;
    let hasConnected = false;

    const refreshKpi = (line: string) => {
      fetch('/api/kpi/summary' + (line === 'ALL' ? '' : '?line_id=' + line))
        .then(res => res.ok ? res.json() : null)
        .then(data => { if (isMounted && lineRef.current === line && data) setKpi(data); })
        .catch(() => {});
    };

    const connectWebSocket = () => {
      if (wsRef.current?.readyState === WebSocket.OPEN) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/ws/telemetry`;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isMounted) return;
          console.log("Connected to Real-Time Telemetry Stream via WebSocket");
          setConnection('connected');
          if (hasConnected) void fetchAllData();
          hasConnected = true;
        };

        ws.onmessage = (messageEvent) => {
          if (!isMounted) return;
          try {
            const payload = JSON.parse(messageEvent.data);
            const line = lineRef.current;
            const inScope = (item: { line_id: string }) => line === 'ALL' || item.line_id === line;

            if (payload.type === 'INITIAL_SNAPSHOT') {
              if (payload.machines) setMachines(payload.machines.filter(inScope));
              if (payload.events) setEvents(prev => mergeEvents(prev, payload.events.filter(inScope)));
              if (payload.kpi && line === 'ALL') setKpi(payload.kpi);
            } else if (payload.type === 'NEW_TELEMETRY') {
              const newItems: TelemetryEvent[] = (payload.events || []).filter(inScope);
              if (newItems.length > 0) {
                const at = Date.now();
                ++feedRevision.current;
                const event = newItems.reduce((latest, item) => item.event_id > latest.event_id ? item : latest);
                setLastDelivery(prev => ({ at, event, count: newItems.length, total: (prev?.total ?? 0) + newItems.length }));
                setArrivals(prev => [...prev.filter(batch => at - batch.at < HIGHLIGHT_MS), { at, events: newItems }]);
                setEvents(prev => mergeEvents(prev, newItems));

                // Check for alerts to play sound
                const hasBreakdown = newItems.some(e => e.category === 'Unplanned Downtime');
                const hasDefect = newItems.some(e => e.defect_units > 0);
                if (hasBreakdown) {
                  audioAlert.playAlarm('breakdown');
                  setIsAlertDismissed(false);
                } else if (hasDefect) {
                  audioAlert.playAlarm('defect');
                }
              }
            } else if (payload.type === 'ML_HEALTH_UPDATE') {
              const updated: TelemetryEvent[] = (payload.events ?? []).filter(inScope);
              ++feedRevision.current;
              setEvents(prev => mergeEvents(prev, updated));
              setLastDelivery(prev => prev && ({
                ...prev, event: updated.find(item => item.event_id === prev.event.event_id) ?? prev.event,
              }));
            } else if (payload.type === 'MACHINES_UPDATE') {
              if (payload.machines) setMachines(payload.machines.filter(inScope));
            } else if (payload.type === 'KPI_UPDATE') {
              if (payload.kpi && line === 'ALL') {
                setKpi(payload.kpi);
              } else if (line !== 'ALL') {
                refreshKpi(line);
              }
            } else if (payload.type === 'TELEMETRY_CLEARED') {
              resetFeed();
              fetchAllData();
            } else if (payload.type === 'OEE_CLEARED') {
              setOeeData([]);
              fetchAllData();
            }
          } catch (e) {
            console.error("Error parsing WS message:", e);
          }
        };

        ws.onclose = () => {
          if (!isMounted) return;
          console.warn("WebSocket closed. Attempting reconnect in 3s...");
          setConnection('offline');
          setArrivals([]);
          reconnectTimeoutRef.current = setTimeout(connectWebSocket, 3000);
        };

        ws.onerror = (err) => {
          console.warn("WebSocket error:", err);
          ws.close();
        };
      } catch (e) {
        console.warn("Failed to initiate WebSocket:", e);
        setConnection('offline');
        reconnectTimeoutRef.current = setTimeout(connectWebSocket, 4000);
      }
    };

    connectWebSocket();

    // A scheduler run changes both the chart and the headline KPI without a new cycle.
    const intervalOee = setInterval(() => {
      refreshKpi(lineRef.current);
      fetch('/api/oee/hourly')
        .then(res => res.ok ? res.json() : null)
        .then(data => { if (isMounted && Array.isArray(data)) setOeeData(data); })
        .catch(() => {});
    }, 15000);

    return () => {
      isMounted = false;
      ++requestId.current;
      clearInterval(intervalOee);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [fetchAllData, resetFeed]);

  return (
    <div className="plant-shell min-h-screen text-slate-800 flex flex-col font-sans relative">
      <a href="#main-content" className="skip-link">{lang === 'th' ? 'ข้ามไปเนื้อหา' : 'Skip to content'}</a>

      {/* Top Navbar */}
      <Navbar
        connection={connection}
        lastDelivery={lastDelivery}
        receiving={arrivals.length > 0}
        onOpenFeed={openFeed}
        selectedLine={selectedLine}
        onSelectLine={handleSelectLine}
        onRefreshAll={() => fetchAllData()}
      />

      {/* Main Routed Content Area */}
      <main id="main-content" className="flex-1 w-full pb-12" tabIndex={-1}>
        {apiStatus !== 'ready' && <div className={`connection-notice ${apiStatus === 'error' ? 'is-error' : ''}`} role="status"><AlertTriangle size={17} /><span>{apiStatus === 'loading' ? (lang === 'th' ? 'กำลังเชื่อมต่อ API เพื่อโหลดข้อมูล…' : 'Connecting to the API…') : (lang === 'th' ? 'โหลดข้อมูลจาก API ไม่สำเร็จ ตรวจสอบ backend และฐานข้อมูล หากมีข้อมูลเดิมบนหน้าจอ ข้อมูลนั้นอาจไม่เป็นปัจจุบัน' : 'Could not load API data. Check the backend and database. Previously displayed data may be stale.')}</span><Link to="/#start-guide">{lang === 'th' ? 'วิธีเริ่มต้น' : 'Setup guide'}</Link><button onClick={() => fetchAllData()}>{lang === 'th' ? 'ลองอีกครั้ง' : 'Retry'}</button></div>}
        <Routes>
          <Route path="/" element={
            <HomePage apiStatus={apiStatus} kpi={kpi} machines={machines} latestEvent={lastDelivery?.event ?? events[0]} receivedAt={lastDelivery?.at}
              receiving={arrivals.length > 0}
              selectedLine={selectedLine} onSelectLine={handleSelectLine}
              onSelectMachine={setSelectedMachineFilter}
              simulation={{ run: simulation, onRun: simulate, disabled: etlRunning, onOpenFeed: openFeed }}
            />
          } />
          <Route
            path="/monitor"
            element={
              <MonitorPage
                machines={machines}
                events={events}
                newEventIds={newEventIds}
                activeUpdateKeys={activeUpdateKeys}
                hoveredMachine={hoveredMachine}
                onHoverMachine={setHoveredMachine}
                selectedMachineFilter={selectedMachineFilter}
                onSelectMachine={setSelectedMachineFilter}
                selectedLine={selectedLine}
                kpi={kpi}
                isAlertDismissed={isAlertDismissed}
                onDismissAlert={() => setIsAlertDismissed(true)}
                onClearTelemetry={handleClearTelemetry}
              />
            }
          />
          <Route
            path="/analytics"
            element={
              <React.Suspense fallback={<div className="workspace-page" role="status">{lang === 'th' ? 'กำลังโหลดกราฟ…' : 'Loading charts…'}</div>}>
                <AnalyticsPage
                  oeeData={oeeData}
                  selectedLine={selectedLine}
                  onClearOee={handleClearOee}
                  onRefreshOee={() => fetchAllData()}
                />
              </React.Suspense>
            }
          />
          <Route
            path="/operations"
            element={
              <OperationsPage
                onRefreshAll={() => fetchAllData()}
                simulation={simulation}
                etlRunning={etlRunning}
                setEtlRunning={setEtlRunning}
                onSimulate={simulate}
                onOpenFeed={openFeed}
              />
            }
          />
          {/* Fallback to Home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="plant-footer">
        <span>MfgPulse / {lang === 'th' ? 'ระบบติดตามการผลิต' : 'Production monitoring'}</span>
        <span>{lang === 'th' ? 'ต้นแบบสำหรับข้อมูลสายการผลิตจำลอง' : 'Prototype for simulated manufacturing data'}</span>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
};

export default App;
