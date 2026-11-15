import React, { useState } from 'react';
import { Check, Copy, Terminal, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export const StartupGuide: React.FC = () => {
  const { lang } = useLanguage();
  const th = lang === 'th';
  const [copyState, setCopyState] = useState<{ command: string; ok: boolean } | null>(null);
  const commands = [
    { title: th ? 'เปิดฐานข้อมูล แล้วรอจน pg_isready แสดง accepting connections' : 'Start database; wait for pg_isready to report accepting connections', command: 'docker compose up -d postgres\ndocker compose exec postgres pg_isready -U mfg_user -d manufacturing_db' },
    { title: th ? 'เตรียมตารางสำหรับฐานข้อมูลใหม่หรือฐานเดิม' : 'Prepare tables for a new or existing local database', command: 'Get-Content init_db.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db\nGet-Content migrations/002_add_sensor_telemetry.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db\nGet-Content create_datamart.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db\nGet-Content create_logs_table.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U mfg_user -d manufacturing_db' },
    { title: th ? 'เปิด API และหน้าเว็บ' : 'Start API and frontend', command: 'docker compose up -d --build backend frontend' },
    { title: th ? 'เปิด Terminal ใหม่: ตรวจจับข้อมูลที่เข้ามาใหม่' : 'New terminal: monitor incoming events', command: 'python stream_monitor.py' },
    { title: th ? 'เปิด Terminal อีกหน้าต่าง: สร้างข้อมูลจำลอง' : 'Another terminal: generate telemetry', command: 'python simulator.py' },
  ];
  const copy = async (command: string) => {
    try { await navigator.clipboard.writeText(command); setCopyState({ command, ok: true }); }
    catch { setCopyState({ command, ok: false }); }
  };
  return (
    <section id="start-guide" className="guide-panel scroll-mt-24">
      <div className="section-heading"><div><h2>{th ? 'วิธีเริ่มต้นใช้งาน' : 'Getting started'}</h2><p>{th ? 'ขั้นตอนสำหรับผู้เริ่มใช้ระบบสาธิต' : 'Steps for using the demonstration system.'}</p></div><Terminal size={21} className="text-blue-700" /></div>
      <div className="guide-steps">
        {[
          [th ? 'เปิดระบบในเครื่อง' : 'Start locally', th ? 'เปิด Docker Desktop แล้วเริ่มฐานข้อมูล API และหน้าเว็บ' : 'Open Docker Desktop, then start the database, API and frontend.'],
          [th ? 'เปิดตัวตรวจจับและตัวจำลอง' : 'Monitor, then simulate', th ? 'รัน monitor ก่อน แล้วเปิด simulator อีก Terminal เพื่อส่งข้อมูลใหม่' : 'Start the monitor first, then the simulator in a separate terminal.'],
          [th ? 'ติดตามและสรุปผล' : 'Inspect and aggregate', th ? 'ดูเครื่องจักรในหน้าติดตาม แล้วคำนวณ OEE ในหน้าจัดการข้อมูล' : 'Inspect machines in Monitor; calculate OEE in Data operations.'],
        ].map(([title, description], index) => <div key={title} className="guide-step"><span className="step-number">0{index + 1}</span><h3>{title}</h3><p>{description}</p></div>)}
      </div>
      <details className="command-details">
        <summary>{th ? 'สำหรับผู้ดูแลระบบ: คำสั่งเปิดระบบบนเครื่อง' : 'For administrators: local startup commands'}</summary>
        <p className="text-sm text-slate-600 mt-4 mb-3">{th ? 'รันจากโฟลเดอร์โปรเจกต์ ติดตั้ง Python dependencies และเปิด .venv ในแต่ละ Terminal ก่อน ดูขั้นตอนครบใน docs/RUN_LOCAL_TH.md' : 'Run from the project root. Install Python dependencies and activate .venv in each terminal first. Full setup: docs/RUN_LOCAL_TH.md.'}</p>
        {commands.map(({ title, command }) => <div key={command} className="command-row"><div className="min-w-0"><p>{title}</p><code>{command}</code></div><button className="icon-button shrink-0" onClick={() => copy(command)} aria-label={`${th ? 'คัดลอก' : 'Copy'}: ${command}`}>{copyState?.command === command && copyState.ok ? <Check size={16} /> : <Copy size={16} />}</button></div>)}
        {copyState && <p role="status" className="text-sm text-blue-700 mt-3">{copyState.ok ? (th ? 'คัดลอกคำสั่งแล้ว' : 'Command copied') : (th ? 'คัดลอกไม่ได้ กรุณาเลือกข้อความคำสั่งเพื่อคัดลอกด้วยตนเอง' : 'Copy unavailable. Select the command text to copy manually.')}</p>}
      </details>
      <div className="guide-footnote"><span>{th ? 'ปัจจุบัน simulator และ monitor ยังรันผ่าน Terminal • ปุ่มสร้างประวัติบนเว็บสร้างข้อมูลย้อนหลังเท่านั้น' : 'Simulator and monitor still run in terminals. Web history seeding only creates historical data.'}</span><Link to="/operations">{th ? 'จัดการข้อมูล' : 'Data operations'}<ArrowUpRight size={15} /></Link></div>
    </section>
  );
};
