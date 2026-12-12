import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { featureLabel } from '../utils/featureLabel';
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
  const sensors = [
    ['vibration_rms', 'mm/s²'], ['vibration_kurtosis', ''],
    ['bearing_temp_c', '°C'], ['press_force_kn', 'kN'],
    ['motor_current_amp', 'A'], ['hydraulic_pressure_bar', 'bar'],
  ] as const;
  const feature = event.top_root_cause;
  const impact = event.root_cause_impact;
  return (
    <dialog className="event-dialog" ref={dialog} aria-labelledby="event-detail-title"
      onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="event-dialog-inner">
        <header><div><p>{event.line_id} / {event.machine_id}</p><h2 id="event-detail-title">{th ? 'เหตุการณ์' : 'Event'} #{event.event_id}</h2></div>
          <button type="button" onClick={onClose} aria-label={th ? 'ปิดรายละเอียด' : 'Close details'} autoFocus><X size={20} /></button>
        </header>
        <dl>{fields.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        <section className="cycle-score" aria-live="polite">
          <h3>{th ? 'ผลประเมินรอบนี้' : 'Model estimates for this cycle'}</h3>
          {event.health_index == null || event.defect_probability == null
            ? <p>{th ? 'ยังไม่มีผลประเมินสำหรับรอบนี้' : 'No score for this cycle yet.'}</p>
            : <>
              <p>{th ? 'ดัชนีสุขภาพ' : 'Health index'} {event.health_index.toFixed(1)}% · {th ? 'คะแนนของเสีย' : 'Defect score'} {(event.defect_probability * 100).toFixed(1)}%</p>
              {feature && impact != null && impact !== 0 && <>
                <p><strong>{featureLabel(feature, lang)}{event.top_feature_value != null && ' = ' + Number(event.top_feature_value.toFixed(4))}</strong></p>
                <p>{th ? 'ผลต่อคะแนน LightGBM' : 'Impact on LightGBM score'} (TreeSHAP) {impact > 0 ? '+' : ''}{impact.toFixed(4)} log-odds</p>
                <small>{th ? 'แสดงตัวแปรที่มีอิทธิพลสูงสุดต่อคะแนนของเสีย ค่านี้ไม่ได้ยืนยันสาเหตุของเครื่องขัดข้อง' : 'Largest contribution to the defect score. This does not diagnose a machine fault.'}</small>
              </>}
            </>}
        </section>
        <dl>{sensors.map(([key, unit]) => <div key={key}>
          <dt>{featureLabel(key, lang)}</dt>
          <dd>{event[key] == null ? '—' : event[key].toLocaleString(lang) + ' ' + unit}</dd>
        </div>)}</dl>
        <Link className="primary-button" to="/monitor#events" onClick={() => { onSelectMachine(`${event.line_id}_${event.machine_id}`); onClose(); }}>
          {th ? 'ดูเหตุการณ์ของเครื่องนี้' : 'View this machine’s events'}<ArrowRight size={16} />
        </Link>
      </div>
    </dialog>
  );
}
