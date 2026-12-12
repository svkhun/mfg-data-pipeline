import React, { useState } from 'react';
import { Check, Copy, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export const StartupGuide: React.FC = () => {
  const { lang } = useLanguage();
  const th = lang === 'th';
  const [copyState, setCopyState] = useState<{ command: string; ok: boolean } | null>(null);
  const commands = [
    { title: th ? 'เปิดระบบพร้อมตัวประเมินโมเดล' : 'Start the stack and scoring monitor', command: 'docker compose up -d --build' },
    { title: th ? 'ตรวจสอบบริการ' : 'Check services', command: 'docker compose ps' },
    { title: th ? 'ส่งข้อมูลสดจาก Terminal' : 'Stream live readings from a terminal', command: 'python simulator.py' },
  ];
  const copy = async (command: string) => {
    try { await navigator.clipboard.writeText(command); setCopyState({ command, ok: true }); }
    catch { setCopyState({ command, ok: false }); }
  };
  return (
    <section id="start-guide" className="guide-panel">
      <div className="section-heading"><div><h2>{th ? 'วิธีเริ่มต้นใช้งาน' : 'Getting started'}</h2><p>{th ? 'ขั้นตอนสำหรับผู้เริ่มใช้ระบบสาธิต' : 'Steps for using the demonstration system.'}</p></div></div>
      <div className="guide-steps">
        {[
          [th ? 'เปิดระบบในเครื่อง' : 'Start locally', th ? 'เปิด Docker Desktop แล้วเริ่มฐานข้อมูล API และหน้าเว็บ' : 'Open Docker Desktop, then start the database, API and frontend.'],
          [th ? 'ส่งข้อมูลจำลอง' : 'Simulate cycles', th ? 'Compose เปิด monitor ให้แล้ว ใช้ปุ่มจำลองประวัติหรือเปิด simulator เพื่อส่งข้อมูลสด' : 'Compose starts the monitor. Seed history or run the simulator to stream new readings.'],
          [th ? 'ติดตามและสรุปผล' : 'Inspect and aggregate', th ? 'ดูเครื่องจักรในหน้าติดตาม แล้วคำนวณ OEE ในหน้าจัดการข้อมูล' : 'Inspect machines in Monitor; calculate OEE in Data operations.'],
        ].map(([title, description], index) => <div key={title} className="guide-step"><span className="step-number">0{index + 1}</span><h3>{title}</h3><p>{description}</p></div>)}
      </div>
      <details className="command-details">
        <summary>{th ? 'สำหรับผู้ดูแลระบบ: คำสั่งเปิดระบบบนเครื่อง' : 'For administrators: local startup commands'}</summary>
        <p className="text-sm text-slate-600 mt-4 mb-3">{th ? 'ตั้งค่า POSTGRES_PASSWORD ใน .env ก่อน แล้วรันจากโฟลเดอร์โปรเจกต์ ดูวิธีเตรียมฐานเดิมใน docs/RUN_LOCAL_TH.md' : 'Set POSTGRES_PASSWORD in .env first. Run from the project root. See docs/RUN_LOCAL_TH.md for existing databases.'}</p>
        {commands.map(({ title, command }) => <div key={command} className="command-row"><div className="min-w-0"><p>{title}</p><code>{command}</code></div><button className="icon-button shrink-0" onClick={() => copy(command)} aria-label={`${th ? 'คัดลอก' : 'Copy'}: ${command}`}>{copyState?.command === command && copyState.ok ? <Check size={16} /> : <Copy size={16} />}</button></div>)}
        {copyState && <p role="status" className="text-sm text-blue-700 mt-3">{copyState.ok ? (th ? 'คัดลอกคำสั่งแล้ว' : 'Command copied') : (th ? 'คัดลอกไม่ได้ กรุณาเลือกข้อความคำสั่งเพื่อคัดลอกด้วยตนเอง' : 'Copy unavailable. Select the command text to copy manually.')}</p>}
      </details>
      <div className="guide-footnote"><span>{th ? 'ตัวจำลองข้อมูลสดรันผ่าน Terminal • ปุ่มสร้างประวัติบนเว็บสร้างข้อมูลย้อนหลังเท่านั้น' : 'Run the live simulator in a terminal. Web history seeding only creates historical data.'}</span><Link to="/operations">{th ? 'จัดการข้อมูล' : 'Data operations'}<ArrowUpRight size={15} /></Link></div>
    </section>
  );
};
