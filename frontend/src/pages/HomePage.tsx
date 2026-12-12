import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CycleRegister } from '../components/CycleRegister';
import { KPISummary, MachineHealth, TelemetryEvent } from '../types';
import { SimulationButton, SimulationControls, SimulationFeedback } from '../components/SimulationPanel';
import { EventDetails } from '../components/EventDetails';
import { useLanguage } from '../context/LanguageContext';
import { StartupGuide } from '../components/StartupGuide';

interface HomePageProps {
  apiStatus: 'loading' | 'ready' | 'error';
  kpi: KPISummary | null;
  machines: MachineHealth[];
  selectedLine: string;
  onSelectLine: (line: string) => void;
  onSelectMachine: (key: string) => void;
  simulation: SimulationControls;
  latestEvent?: TelemetryEvent;
  receivedAt?: number;
  receiving: boolean;
}

export const HomePage: React.FC<HomePageProps> = ({
  apiStatus, kpi, machines, selectedLine, onSelectLine, onSelectMachine, simulation, latestEvent, receivedAt, receiving,
}) => {
  const { lang } = useLanguage();
  const [inspectedEvent, setInspectedEvent] = useState<TelemetryEvent | null>(null);
  const th = lang === 'th';
  const lines = selectedLine === 'ALL' ? ['LINE_01', 'LINE_02'] : [selectedLine];
  const scope = selectedLine === 'ALL' ? (th ? 'ทุกสายการผลิต' : 'All production lines') : selectedLine;
  const count = machines.filter(machine => lines.includes(machine.line_id)).length;
  const loadMessage = apiStatus === 'loading' ? (th ? 'กำลังโหลดข้อมูล' : 'Loading data')
    : apiStatus === 'error' ? (th ? 'โหลดข้อมูลไม่ได้' : 'Data unavailable') : undefined;
  const inspectedCycle = inspectedEvent && machines.flatMap(m => m.recent_history ?? [])
    .find(h => h.event_id === inspectedEvent.event_id && h.time === inspectedEvent.timestamp);
  const time = latestEvent && new Date(receivedAt ?? latestEvent.timestamp);
  const stats = [
    [th ? 'ประสิทธิผลเครื่องจักร' : 'Equipment effectiveness', kpi ? `${kpi.plant_oee_pct.toFixed(1)}%` : '—', th ? 'OEE รายชั่วโมงล่าสุด' : 'Latest hourly OEE'],
    [th ? 'ผลผลิตรวม' : 'Total production', kpi?.total_produced.toLocaleString(lang) ?? '—', kpi ? (th ? `ชิ้นดี ${kpi.total_good.toLocaleString(lang)} · เสีย ${kpi.total_defects.toLocaleString(lang)}` : `${kpi.total_good.toLocaleString(lang)} good · ${kpi.total_defects.toLocaleString(lang)} defective`) : ''],
    [th ? 'อัตราของเสีย' : 'Defect rate', kpi ? `${kpi.defect_rate_pct.toFixed(1)}%` : '—', th ? 'ของเสียเทียบกับผลผลิต' : 'Share of total production'],
    [th ? 'เครื่องจักรที่มีข้อมูล' : 'Machines reporting', kpi || count ? `${count}/${lines.length * 3}` : '—', scope],
  ];

  return (
    <div className="production-log">
      <header className="log-title">
        <div>
          <p>{th ? 'โรงงานจำลอง' : 'Simulated plant'} <span>/</span> {scope}</p>
          <h1 id="overview-title">{th ? 'บันทึกการผลิต' : 'Production log'}</h1>
        </div>
        <div className="log-run">
          <SimulationButton {...simulation} />
          <small>{th ? 'เพิ่มข้อมูลให้ทั้งสองสายและคำนวณ OEE' : 'Adds history to both lines and calculates OEE'}</small>
        </div>
      </header>
      <div className="log-feedback"><SimulationFeedback run={simulation.run} onOpenFeed={simulation.onOpenFeed} /></div>
      <div className="log-spread">
        <CycleRegister loadMessage={loadMessage} machines={machines} lines={lines} selectedLine={selectedLine} onSelectLine={onSelectLine} onInspect={setInspectedEvent} />
        <aside className="event-column">
          <section className={`event-slip ${receiving ? 'receiving' : ''}`} aria-labelledby="slip-title">
            <header>
              <h2 id="slip-title">{receivedAt ? (th ? 'รับล่าสุดทางสตรีม' : 'Last stream delivery') : (th ? 'เหตุการณ์ที่บันทึกล่าสุด' : 'Latest recorded event')}</h2>
              {time && <time dateTime={time.toISOString()}>{time.toLocaleTimeString(lang, { hour12: false })}</time>}
            </header>
            {latestEvent ? <>
              <p className="slip-serial" key={receivedAt ?? latestEvent.event_id}><span>#</span>{latestEvent.event_id}</p>
              <p className="slip-station">{latestEvent.line_id} <span>/</span> {latestEvent.machine_id}</p>
              <dl className="slip-readings">
                <div><dt>{th ? 'เวลาต่อรอบ' : 'Cycle time'}</dt><dd>{latestEvent.cycle_time_sec.toFixed(1)} <small>{th ? 'วิ.' : 's'}</small></dd></div>
                <div><dt>{th ? 'ชิ้นงานดี' : 'Good units'}</dt><dd>{latestEvent.good_units.toLocaleString(lang)}</dd></div>
                <div><dt>{th ? 'ของเสีย' : 'Defects'}</dt><dd>{latestEvent.defect_units.toLocaleString(lang)}</dd></div>
              </dl>
              <button type="button" className="inspect-record" onClick={() => setInspectedEvent(latestEvent)}>
                {th ? 'เปิดบันทึกเหตุการณ์' : 'Open event record'} <span aria-hidden="true">↗</span>
              </button>
            </> : <p className="slip-empty">{loadMessage ?? (th ? 'ยังไม่มีบันทึกในสายการผลิตที่เลือก กดจำลองข้อมูลเพื่อสร้างรอบการผลิตชุดแรก' : 'No events for these lines yet. Run a simulation to record the first cycles.')}</p>}
          </section>
          <Link className="monitor-link" to="/monitor">{th ? 'ติดตามเครื่องจักร' : 'Monitor machines'} <span aria-hidden="true">→</span></Link>
        </aside>
      </div>
      <dl className="output-totals" aria-label={th ? 'สรุปผลการผลิต' : 'Production totals'}>
        {stats.map(([label, value, note]) => <div key={label}><dt>{label}</dt><dd>{value}</dd><dd className="total-note">{note}</dd></div>)}
      </dl>
      <StartupGuide />
      {inspectedEvent && <EventDetails event={inspectedCycle ?? inspectedEvent} onSelectMachine={onSelectMachine} onClose={() => setInspectedEvent(null)} />}
    </div>
  );
};
