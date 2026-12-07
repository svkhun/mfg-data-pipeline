import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { TelemetryEvent } from '../types';

export function EventDetails({ event, onClose, onSelectMachine }: {
  event: TelemetryEvent;
  onClose: () => void;
  onSelectMachine: (key: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { lang, t } = useLanguage();
  const th = lang === 'th';
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const labels = [event.status_name, t.common.statusNormal, t.common.statusMaintenance, t.common.statusJam, t.common.statusFault, t.common.statusNoMaterial];
  const recorded = new Date(event.timestamp);
  const fields = [
    [th ? 'สถานะเครื่องจักร' : 'Machine status', labels[event.status_code] ?? event.status_name],
    [th ? 'เวลาที่บันทึก' : 'Recorded at', recorded.toLocaleString(lang)],
    [th ? 'ชิ้นงานดี' : 'Good units', event.good_units.toLocaleString(lang)],
    [th ? 'ของเสีย' : 'Defective units', event.defect_units.toLocaleString(lang)],
    [th ? 'เวลาต่อรอบ' : 'Cycle time', `${event.cycle_time_sec.toLocaleString(lang)} ${th ? 'วินาที' : 's'}`],
  ];
  return (
    <dialog className="event-dialog" ref={dialog} aria-labelledby="event-detail-title"
      onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="event-dialog-inner">
        <header><div><p>{event.line_id} / {event.machine_id}</p><h2 id="event-detail-title">{th ? 'เหตุการณ์' : 'Event'} #{event.event_id}</h2></div>
          <button type="button" onClick={onClose} aria-label={th ? 'ปิดรายละเอียด' : 'Close details'} autoFocus><X size={20} /></button>
        </header>
        <dl>{fields.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        <Link className="primary-button" to="/monitor#events" onClick={() => onSelectMachine(`${event.line_id}_${event.machine_id}`)}>
          {th ? 'ดูเหตุการณ์ของเครื่องนี้' : 'View this machine’s events'}<ArrowRight size={16} />
        </Link>
      </div>
    </dialog>
  );
}
