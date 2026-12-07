import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import type { TelemetryEvent } from '../types';

export interface Delivery {
  at: number;
  event: TelemetryEvent;
  count: number;
  total: number;
}

export type StreamConnection = 'connecting' | 'connected' | 'offline';

interface StreamActivityProps {
  connection: StreamConnection;
  receiving: boolean;
  lastDelivery: Delivery | null;
  onOpenFeed: () => void;
}

export function StreamActivity({ connection, receiving, lastDelivery, onOpenFeed }: StreamActivityProps) {
  const { lang } = useLanguage();
  const th = lang === 'th';
  const live = connection === 'connected' && receiving;
  const status = connection === 'offline' ? (th ? 'สตรีมขาดการเชื่อมต่อ' : 'Stream disconnected')
    : connection === 'connecting' ? (th ? 'กำลังเชื่อมต่อสตรีม' : 'Connecting to stream')
    : live ? (th ? 'กำลังรับข้อมูลใหม่' : 'Receiving events')
    : (th ? 'เชื่อมต่อแล้ว · รอข้อมูลใหม่' : 'Connected · waiting for events');
  const time = lastDelivery && new Date(lastDelivery.at).toLocaleTimeString(lang, { hour12: false });

  return (
    <div className={`stream-activity ${live ? 'is-live' : ''} ${connection === 'offline' ? 'is-offline' : ''}`}>
      <span className="signal-lamp" aria-hidden="true" />
      <div>
        <strong role="status">{status}</strong>
        <div className="activity-detail">
          {lastDelivery
            ? (th ? `ล่าสุด ${time} · ${lastDelivery.count.toLocaleString(lang)} รายการ` : `Last received ${time} · ${lastDelivery.count.toLocaleString(lang)} ${lastDelivery.count === 1 ? 'event' : 'events'}`)
            : (th ? 'ข้อมูลจำลองจากสายการผลิต' : 'Simulated production telemetry')}
        </div>
      </div>
      {lastDelivery && (
        <div className="activity-total" title={th ? 'จำนวนที่รับตั้งแต่เปิดหน้าหรือเปลี่ยนสายการผลิต' : 'Events received since opening this view or changing lines'}>
          <b>+{lastDelivery.total.toLocaleString(lang)}</b><small>{th ? 'รับสะสม' : 'Received'}</small>
        </div>
      )}
      <Link to="/monitor#events" onClick={onOpenFeed} className="activity-link" aria-label={th ? 'ดูเหตุการณ์ล่าสุด' : 'View recent events'} title={th ? 'ดูเหตุการณ์ล่าสุด' : 'View recent events'}>
        <span>{th ? 'ดูเหตุการณ์' : 'View events'}</span>
        <ArrowUpRight size={18} />
      </Link>
    </div>
  );
}
