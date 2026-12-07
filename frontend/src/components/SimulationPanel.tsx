import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, LoaderCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export type SimulationRun =
  | { state: 'idle' }
  | { state: 'running'; started: number }
  | { state: 'done'; events: number; rows: number; completed: number }
  | { state: 'error' };

export interface SimulationControls {
  run: SimulationRun;
  onRun: () => void;
  disabled: boolean;
  onOpenFeed: () => void;
}

export function SimulationButton({ run, onRun, disabled }: Omit<SimulationControls, 'onOpenFeed'>) {
  const { lang } = useLanguage();
  const th = lang === 'th';
  return (
    <button onClick={onRun} disabled={disabled || run.state === 'running'} className="simulate-button">
      {run.state === 'running' && <LoaderCircle size={18} className="animate-spin" />}
      {run.state === 'running' ? (th ? 'กำลังจำลอง' : 'Simulating') : (th ? 'จำลองข้อมูล 8 ชั่วโมง' : 'Simulate 8 hours')}
    </button>
  );
}

export function SimulationPanel(props: SimulationControls) {
  const { lang } = useLanguage();
  const th = lang === 'th';
  return (
    <section id="simulation" className="simulation-panel" aria-labelledby="simulation-title">
      <div className="simulation-controls">
        <div>
          <h2 id="simulation-title">{th ? 'จำลองการผลิตย้อนหลัง' : 'Simulate production history'}</h2>
          <p>{th ? 'แต่ละรอบจะเพิ่มข้อมูลให้ทั้งสองสายการผลิต และคำนวณ OEE รายชั่วโมง' : 'Each run adds history for both production lines and calculates hourly OEE.'}</p>
        </div>
        <SimulationButton {...props} />
      </div>
      <SimulationFeedback run={props.run} onOpenFeed={props.onOpenFeed} />
    </section>
  );
}

export function SimulationFeedback({ run, onOpenFeed }: Pick<SimulationControls, 'run' | 'onOpenFeed'>) {
  const { lang } = useLanguage();
  const th = lang === 'th';
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (run.state !== 'running') return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [run]);

  return (
    <>
      <div role="status" aria-atomic="true" className="sr-only">
        {run.state === 'running' && (th ? 'เริ่มจำลองข้อมูลแล้ว' : 'Simulation started')}
        {run.state === 'done' && (th ? `จำลองเสร็จแล้ว เพิ่ม ${run.events} เหตุการณ์` : `Simulation complete. Added ${run.events} events.`)}
        {run.state === 'error' && (th ? 'ยืนยันผลการจำลองไม่สำเร็จ' : 'Could not confirm simulation result')}
      </div>
      {run.state === 'running' && (
        <div className="simulation-feedback running">
          <LoaderCircle className="animate-spin" size={21} />
          <strong>{th ? 'กำลังสร้างประวัติและคำนวณ OEE' : 'Generating history and calculating OEE'}</strong>
          <span className="run-elapsed">{Math.max(0, Math.floor((now - run.started) / 1000))} {th ? 'วินาที' : 's'}</span>
        </div>
      )}
      {run.state === 'done' && (
        <div className="simulation-feedback done">
          <CheckCircle2 size={22} />
          <div className="run-receipt">
            <strong>{th ? 'จำลองเสร็จแล้ว' : 'Simulation complete'}</strong>
            <small>{th ? 'เสร็จเมื่อ' : 'Completed at'} {new Date(run.completed).toLocaleTimeString(lang, { hour12: false })}</small>
          </div>
          <dl className="receipt-metrics">
            <div><dt>{th ? 'เหตุการณ์ที่เพิ่ม' : 'Events added'}</dt><dd>{run.events.toLocaleString(lang)}</dd></div>
            <div><dt>{th ? 'รายการ OEE ที่อัปเดต' : 'OEE records updated'}</dt><dd>{run.rows.toLocaleString(lang)}</dd></div>
          </dl>
          <div className="receipt-links">
            <Link to="/monitor#events" onClick={onOpenFeed}>{th ? 'ดูเหตุการณ์' : 'View events'}<ArrowRight size={15} /></Link>
            <Link to="/analytics">{th ? 'ดูรายงาน OEE' : 'View OEE report'}<ArrowRight size={15} /></Link>
          </div>
        </div>
      )}
      {run.state === 'error' && (
        <div className="simulation-feedback error"><AlertCircle size={21} /><div><strong>{th ? 'ยืนยันผลการจำลองไม่สำเร็จ' : 'Could not confirm the simulation result'}</strong><p>{th ? 'ตรวจการเชื่อมต่อและดูเหตุการณ์ล่าสุดก่อนกดจำลองอีกครั้ง' : 'Check the connection and recent events before running again.'}</p></div><Link to="/monitor#events" onClick={onOpenFeed}>{th ? 'ดูเหตุการณ์' : 'View events'}<ArrowRight size={15} /></Link></div>
      )}
    </>
  );
}
