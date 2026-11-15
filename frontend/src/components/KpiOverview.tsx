import React from 'react';
import { KPISummary } from '../types';
import { useLanguage } from '../context/LanguageContext';

export const KpiOverview: React.FC<{ kpi: KPISummary | null }> = ({ kpi }) => {
  const { lang } = useLanguage();
  if (!kpi) return null;
  const th = lang === 'th';
  const downtime = kpi.unplanned_downtime_sec;
  const items = [
    { title: th ? 'ประสิทธิผลเครื่องจักร (OEE)' : 'Equipment effectiveness (OEE)', value: `${kpi.plant_oee_pct.toFixed(1)}%`, note: th ? 'จากผลสรุปรายชั่วโมงล่าสุด' : 'From the latest hourly summaries' },
    { title: th ? 'จำนวนผลิตทั้งหมด' : 'Total units produced', value: kpi.total_produced.toLocaleString(lang), note: th ? `ชิ้นงานดี ${kpi.total_good.toLocaleString()} ชิ้น` : `${kpi.total_good.toLocaleString()} good units` },
    { title: th ? 'อัตราของเสีย' : 'Defect rate', value: `${kpi.defect_rate_pct.toFixed(1)}%`, note: th ? `พบของเสีย ${kpi.total_defects.toLocaleString()} ชิ้น` : `${kpi.total_defects.toLocaleString()} defective units` },
    { title: th ? 'เวลาหยุดฉุกเฉินสะสม' : 'Recorded unplanned downtime', value: downtime >= 3600 ? `${(downtime / 3600).toFixed(1)} ${th ? 'ชม.' : 'hr'}` : `${(downtime / 60).toFixed(1)} ${th ? 'นาที' : 'min'}`, note: th ? 'รวมจากข้อมูลเหตุการณ์ที่บันทึก' : 'Total from recorded events' },
  ];
  return (
    <section aria-label={th ? 'ข้อมูลสรุปเครื่องจักร' : 'Machine data summary'} className="overview-stats">
      {items.map(({ title, value, note }) => <div className="overview-stat" key={title}><div>{title}</div><strong>{value}</strong><small>{note}</small></div>)}
    </section>
  );
};
