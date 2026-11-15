import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Factory, Gauge, Layers, BarChart3, Database } from 'lucide-react';
import { KPISummary, MachineHealth } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { StartupGuide } from '../components/StartupGuide';

interface HomePageProps {
  kpi: KPISummary | null;
  machines: MachineHealth[];
  selectedLine: string;
}

export const HomePage: React.FC<HomePageProps> = ({ kpi, machines, selectedLine }) => {
  const { lang } = useLanguage();
  const th = lang === 'th';
  const lines = selectedLine === 'ALL' ? ['LINE_01', 'LINE_02'] : [selectedLine];
  const machineCount = machines.filter(machine => selectedLine === 'ALL' || machine.line_id === selectedLine).length;
  const stats = [
    {
      label: th ? 'ประสิทธิผลเครื่องจักร (OEE)' : 'Equipment effectiveness (OEE)',
      value: kpi ? `${kpi.plant_oee_pct.toFixed(1)}%` : '—',
      note: th ? 'จากข้อมูลสรุปรายชั่วโมงล่าสุด' : 'From the latest hourly summaries',
      icon: Gauge,
    },
    {
      label: th ? 'จำนวนผลิตทั้งหมด' : 'Total units produced',
      value: kpi ? kpi.total_produced.toLocaleString(lang) : '—',
      note: kpi
        ? (th ? `ชิ้นงานดี ${kpi.total_good.toLocaleString()} / ของเสีย ${kpi.total_defects.toLocaleString()}` : `${kpi.total_good.toLocaleString()} good / ${kpi.total_defects.toLocaleString()} defective`)
        : (th ? 'ยังไม่ได้รับข้อมูล' : 'Data unavailable'),
      icon: Layers,
    },
    {
      label: th ? 'เครื่องจักรที่มีข้อมูล' : 'Machines with data',
      value: kpi ? `${machineCount} / ${selectedLine === 'ALL' ? 6 : 3}` : '—',
      note: th ? 'จำนวนเครื่องจักรในข้อมูลที่แสดง' : 'Machines represented in this view',
      icon: Factory,
    },
    {
      label: th ? 'อัตราของเสีย' : 'Defect rate',
      value: kpi ? `${kpi.defect_rate_pct.toFixed(1)}%` : '—',
      note: th ? 'จำนวนของเสียเทียบกับจำนวนผลิตทั้งหมด' : 'Defective units as a share of total output',
      icon: Activity,
    },
  ];
  const tasks = [
    {
      path: '/monitor', icon: Activity,
      title: th ? 'ติดตามเครื่องจักร' : 'Monitor machines',
      description: th ? 'ดูสถานะเครื่องจักร สัญญาณเซนเซอร์ และรายการเหตุการณ์ล่าสุด' : 'Review machine states, sensor readings and recent events.',
      action: th ? 'ดูสถานะเครื่องจักร' : 'View machine status',
    },
    {
      path: '/analytics', icon: BarChart3,
      title: th ? 'วิเคราะห์ประสิทธิผลการผลิต' : 'Review production effectiveness',
      description: th ? 'ดูแนวโน้ม OEE และเปรียบเทียบความพร้อม ประสิทธิภาพ และคุณภาพ' : 'Compare OEE trends, availability, performance and quality.',
      action: th ? 'ดูรายงาน OEE' : 'View OEE report',
    },
    {
      path: '/operations', icon: Database,
      title: th ? 'เตรียมและประมวลผลข้อมูล' : 'Prepare and process data',
      description: th ? 'สร้างประวัติจำลอง คำนวณ OEE และตรวจสอบประวัติการประมวลผล' : 'Create demo history, calculate OEE and review processing history.',
      action: th ? 'จัดการข้อมูล' : 'Manage data',
    },
  ];

  return (
    <div className="overview-page">
      <header className="page-heading">
        <div>
          <h1>{th ? 'ภาพรวมการผลิต' : 'Production overview'}</h1>
          <p>{th ? 'ตรวจสอบข้อมูลสรุป และเลือกงานที่ต้องการดำเนินการ' : 'Review the summary and select a task to continue.'}</p>
        </div>
        <a href="#start-guide" className="secondary-button">{th ? 'วิธีใช้งานระบบ' : 'How to use this system'}</a>
      </header>

      <section aria-label={th ? 'ข้อมูลสรุปการผลิต' : 'Production summary'}>
        <div className="section-heading">
          <h2>{th ? 'ข้อมูลสรุป' : 'Summary'}</h2>
          <span className="scope-label">{selectedLine === 'ALL' ? (th ? 'ทุกสายการผลิต' : 'All production lines') : selectedLine}</span>
        </div>
        <div className="overview-stats">
          {stats.map(({ label, value, note, icon: Icon }) => (
            <div key={label} className="overview-stat">
              <div className="flex items-center justify-between gap-3"><span>{label}</span><Icon size={18} /></div>
              <strong>{value}</strong>
              <small>{note}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="line-overview">
        <div className="section-heading">
          <div><h2>{th ? 'ข้อมูลแยกตามสายการผลิต' : 'Production line summary'}</h2><p>{th ? 'สถานะจากข้อมูลล่าสุดที่ระบบได้รับ' : 'States from the latest available machine records.'}</p></div>
          <Link to="/monitor" className="text-link">{th ? 'ดูรายละเอียดเครื่องจักร' : 'View machines'}<ArrowRight size={16} /></Link>
        </div>
        <div className="overflow-x-auto">
          <table className="line-table">
            <thead><tr>
              <th scope="col">{th ? 'สายการผลิต' : 'Production line'}</th>
              <th scope="col">{th ? 'เครื่องจักรที่มีข้อมูล' : 'Machines with data'}</th>
              <th scope="col">{th ? 'เหตุขัดข้องที่พบ' : 'Reported incidents'}</th>
              <th scope="col">{th ? 'ข้อมูลเครื่องจักรล่าสุด' : 'Latest machine data'}</th>
            </tr></thead>
            <tbody>{lines.map(line => {
              const data = machines.filter(machine => machine.line_id === line);
              const incidents = data.filter(machine => machine.category === 'Unplanned Downtime').length;
              const latest = data.reduce((value, machine) => Math.max(value, Date.parse(machine.timestamp) || 0), 0);
              return <tr key={line}>
                <td>{line}</td>
                <td>{data.length} / 3 {th ? 'เครื่อง' : 'machines'}</td>
                <td>{data.length === 0 ? '—' : `${incidents} ${th ? 'เครื่อง' : 'machines'}`}</td>
                <td>{latest ? new Intl.DateTimeFormat(th ? 'th-TH' : 'en-GB', { dateStyle: 'short', timeStyle: 'medium' }).format(latest) : (th ? 'ยังไม่มีข้อมูล' : 'No data yet')}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        <p className="data-note">{th ? 'เวลาที่แสดงเป็นเวลาตามเครื่องของผู้ใช้งาน ข้อมูลที่มีอยู่ไม่ได้ยืนยันว่าตัวจำลองกำลังทำงาน' : 'Times use your device timezone. Available records do not confirm that the simulator is running.'}</p>
      </section>
      <section className="task-panel">
        <div className="section-heading"><h2>{th ? 'งานที่ใช้งานบ่อย' : 'Common tasks'}</h2></div>
        <div className="task-list">
          {tasks.map(({ path, icon: Icon, title, description, action }) => (
            <Link key={path} to={path} className="task-link">
              <h3><Icon size={20} />{title}</h3>
              <p>{description}</p>
              <span>{action}<ArrowRight size={16} /></span>
            </Link>
          ))}
        </div>
      </section>

      <StartupGuide />
    </div>
  );
};
