import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import type { MachineHealth, TelemetryEvent } from '../types';

const stations = ['CNC_A', 'CNC_B', 'ROBOT_ARM'];
const sampleCount = 5;

function recentCycles(machine: MachineHealth): TelemetryEvent[] {
  if (!machine.recent_history?.length) return [machine];
  return machine.recent_history.slice(0, sampleCount).reverse().map(({ time, ...cycle }) => ({
    ...cycle, line_id: machine.line_id, machine_id: machine.machine_id, timestamp: time,
  }));
}

export function CycleRegister({ loadMessage, machines, lines, selectedLine, onSelectLine, onInspect }: {
  loadMessage?: string;
  machines: MachineHealth[];
  lines: string[];
  selectedLine: string;
  onSelectLine: (line: string) => void;
  onInspect: (event: TelemetryEvent) => void;
}) {
  const { lang } = useLanguage();
  const th = lang === 'th';
  const statusLabels = th
    ? ['', 'เดินเครื่อง', 'ซ่อมบำรุง', 'เครื่องติดขัด', 'เซนเซอร์ขัดข้อง', 'ขาดวัตถุดิบ']
    : ['', 'Running', 'Maintenance', 'Machine jam', 'Sensor fault', 'No material'];
  const groups = lines.map(line => {
    const rows = stations.map(id => {
      const machine = machines.find(m => m.line_id === line && m.machine_id === id);
      return { id, machine, cycles: machine ? recentCycles(machine) : [] };
    });
    return { line, rows };
  });
  const values = groups.flatMap(group => group.rows.flatMap(row => [
    row.machine?.target_cycle_time_sec ?? 0, ...row.cycles.map(cycle => cycle.cycle_time_sec),
  ]));
  const ceiling = Math.max(10, Math.ceil(Math.max(...values) / 10) * 10);
  const y = (seconds: number) => 92 - seconds / ceiling * 84;

  return (
    <section className="cycle-register" aria-labelledby="cycle-title">
      <header className="register-heading">
        <div><h2 id="cycle-title">{th ? 'เวลาต่อรอบเครื่องจักร' : 'Machine cycle times'}</h2>
          <p>{th ? '5 รอบล่าสุดของแต่ละเครื่อง · เลือกจุดเพื่อเปิดบันทึก' : 'Last 5 cycles per machine · select a reading to inspect it'}</p>
        </div>
        <span className="scale-caption">{th ? 'สเกล' : 'Scale'} 0–{ceiling} {th ? 'วิ.' : 's'}</span>
      </header>
      {groups.map(({ line, rows }) => (
        <section className="register-line" key={line} aria-label={line}>
          <header><h3>{line}</h3>
            <Link to="/monitor" onClick={() => { if (line !== selectedLine) onSelectLine(line); }}
              aria-label={th ? `ดูเครื่องจักร ${line}` : `Inspect ${line} machines`}>
              {th ? 'ดูเครื่องจักร' : 'Inspect line'} <span aria-hidden="true">↗</span>
            </Link>
          </header>
          {rows.map(({ id, machine, cycles }) => {
            const offset = sampleCount - cycles.length;
            const points = cycles.map((event, index) => ({
              event, x: (index + offset + 0.5) * 100 / sampleCount, y: y(event.cycle_time_sec),
            }));
            return (
              <div key={id} className="register-row">
                <div className="station-id"><strong>{id}</strong>
                  {machine && <small data-category={machine.category}>{statusLabels[machine.status_code] || machine.status_name}</small>}
                </div>
                <div className="cycle-track">
                  {machine ? <>
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <line className="target-trace" x1="0" x2="100" y1={y(machine.target_cycle_time_sec)} y2={y(machine.target_cycle_time_sec)} />
                      <polyline className="cycle-trace" points={points.map(point => `${point.x},${point.y}`).join(' ')} />
                    </svg>
                    {points.map(({ event, x, y: position }) => {
                      const label = `${line} / ${id} · #${event.event_id} · ${event.cycle_time_sec.toFixed(1)} ${th ? 'วินาที' : 's'}`;
                      return <button type="button" key={event.event_id} style={{ left: `${x - 10}%` }}
                        className={event.event_id === machine.event_id ? 'last-reading' : ''}
                        aria-label={label} onClick={() => onInspect(event)}>
                        <span className="reading-dot" style={{ top: `${position}%` }} />
                        <span className="reading-tip" aria-hidden="true">#{event.event_id} · {event.cycle_time_sec.toFixed(1)} {th ? 'วิ.' : 's'}</span>
                      </button>;
                    })}
                  </> : <span className="track-empty">{loadMessage ?? (th ? 'ยังไม่มีรอบที่บันทึก' : 'No cycles recorded')}</span>}
                </div>
                <div className="cycle-value">{machine ? machine.cycle_time_sec.toFixed(1) : '—'} <small>{th ? 'วิ.' : 's'}</small></div>
              </div>
            );
          })}
        </section>
      ))}
      <div className="trace-key">
        <span>{th ? 'อ่านจากซ้ายไปขวา' : 'Read left to right'}</span>
        <span><b aria-hidden="true" />{th ? 'รอบล่าสุด' : 'Latest cycle'}</span>
        <span><i aria-hidden="true" />{th ? 'เป้าหมายเวลาต่อรอบ' : 'Cycle target'}</span>
      </div>
    </section>
  );
}
