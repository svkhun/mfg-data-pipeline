import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Play,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Database,
  Terminal,
  Check,
  Copy,
  Trash2,
  AlertTriangle,
  Sparkles
} from 'lucide-react';
import { ExecutionLog } from '../types';
import { audioAlert } from '../utils/audioAlert';
import { useLanguage } from '../context/LanguageContext';
import { Link } from 'react-router-dom';

interface OperationsPageProps {
  onRefreshAll: () => void;
}

export const OperationsPage: React.FC<OperationsPageProps> = ({ onRefreshAll }) => {
  const { t, lang } = useLanguage();
  const [logs, setLogs] = useState<ExecutionLog[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [etlRunning, setEtlRunning] = useState<boolean>(false);
  const [etlResult, setEtlResult] = useState<{ message: string; success: boolean } | null>(null);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);
  const [resetResult, setResetResult] = useState<{ message: string; success: boolean } | null>(null);
  const [seedingHistory, setSeedingHistory] = useState<boolean>(false);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/logs?limit=25');
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      }
    } catch (err) {
      console.error("Failed to fetch logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const handleTriggerEtl = async () => {
    try {
      setEtlRunning(true);
      setEtlResult(null);
      const res = await fetch('/api/etl/trigger', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setEtlResult({
          message: t.nav.etlSuccessToast(data.rows_affected, data.duration_sec),
          success: true
        });
        audioAlert.playAlarm('success');
        fetchLogs();
        onRefreshAll();
      } else {
        setEtlResult({
          message: data.detail ? `${t.nav.etlErrorToast}: ${data.detail}` : t.nav.etlErrorToast,
          success: false
        });
        audioAlert.playAlarm('defect');
      }
    } catch {
      setEtlResult({
        message: t.nav.etlErrorToast,
        success: false
      });
    } finally {
      setEtlRunning(false);
    }
  };

  const handleSeedHistory = async () => {
    try {
      setSeedingHistory(true);
      setEtlResult(null);
      const res = await fetch('/api/demo/seed-history?hours=8', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setEtlResult({
          message: lang === 'th'
            ? `จำลองประวัติ 8 ชั่วโมงสำเร็จ: สร้าง ${data.events_generated} สัญญาณ และประมวลผล ${data.etl_summary?.rows_affected ?? '—'} รายการเข้า Data Mart เรียบร้อย`
            : `Demo history seeded: created ${data.events_generated} events across 8 hours`,
          success: true
        });
        audioAlert.playAlarm('success');
        fetchLogs();
        onRefreshAll();
      } else {
        setEtlResult({
          message: data.detail || 'Failed to seed history',
          success: false
        });
        audioAlert.playAlarm('defect');
      }
    } catch {
      setEtlResult({
        message: 'Failed to seed history',
        success: false
      });
    } finally {
      setSeedingHistory(false);
    }
  };

  const handleResetLogs = async () => {
    try {
      setResetting(true);
      const res = await fetch('/api/logs', { method: 'DELETE' });
      if (res.ok) {
        setLogs([]);
        setResetResult({
          message: t.operations.resetSuccessToast,
          success: true
        });
        audioAlert.playAlarm('success');
        setIsResetModalOpen(false);
        onRefreshAll();
      } else {
        const data = await res.json().catch(() => ({}));
        setResetResult({
          message: data.detail || t.operations.resetErrorToast,
          success: false
        });
        audioAlert.playAlarm('defect');
      }
    } catch {
      setResetResult({
        message: t.operations.resetErrorToast,
        success: false
      });
      audioAlert.playAlarm('defect');
    } finally {
      setResetting(false);
      setTimeout(() => setResetResult(null), 6000);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCmd(id);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  const runbookCommands = [
    {
      id: 'cmd-sim',
      title: lang === 'th' ? '1. เครื่องจำลองสัญญาณเซนเซอร์ Edge Telemetry' : '1. IoT Edge Sensor Telemetry Simulator',
      desc: lang === 'th' ? 'จำลองโหนด PLC จำนวน 6 เครื่องส่งสัญญาณข้อมูลทุก 2 วินาที' : 'Simulates 6 shopfloor PLC nodes streaming events every 2 seconds.',
      cmd: 'python simulator.py'
    },
    {
      id: 'cmd-stream',
      title: lang === 'th' ? '2. สตรีมมอนิเตอร์ตรวจจับความผิดปกติแบบเรียลไทม์' : '2. Real-time Stream Anomaly Monitor',
      desc: lang === 'th' ? 'เฝ้าระวังความผิดปกติ ตรวจจับของเสียต่อเนื่อง และตรวจคุณภาพข้อมูล' : 'Monitors raw streams, detects consecutive defects, and flags anomaly incidents.',
      cmd: 'python stream_monitor.py'
    },
    {
      id: 'cmd-etl',
      title: lang === 'th' ? '3. ไปป์ไลน์คำนวณและสรุปผล OEE รายชั่วโมง' : '3. Hourly OEE Batch Aggregation Pipeline',
      desc: lang === 'th' ? 'ดึงข้อมูลดิบ คำนวณ A / P / Q และ Upsert เข้าตาราง Data Mart' : 'Extracts telemetry, computes Availability, Performance, and Quality, and upserts to Data Mart.',
      cmd: 'python batch_etl.py'
    },
    {
      id: 'cmd-analysis',
      title: lang === 'th' ? '4. รายงานสรุปดัชนีชี้วัดโรงงานผ่าน Terminal' : '4. Executive Summary CLI Report',
      desc: lang === 'th' ? 'สร้างตารางสรุปผล OEE และสถิติภาพรวมโรงงานแบบ ASCII จาก Data Mart' : 'Generates ASCII dashboard table summary of plant KPIs from the Data Mart.',
      cmd: 'python run_analysis.py'
    }
  ];

  return (
    <div className="space-y-6 max-w-[1750px] mx-auto px-4 lg:px-8 py-6 pb-14">
      <div className="operations-notice"><Terminal size={20} /><div><strong>{lang === 'th' ? 'เริ่มจากข้อมูลจำลอง แล้วสำรวจผลลัพธ์' : 'Start with simulated data, then explore results'}</strong><p>{lang === 'th' ? 'สร้างประวัติ 8 ชม. เพื่อดู OEE ได้จากหน้านี้ ส่วนข้อมูลต่อเนื่องและการตรวจจับยังต้องเปิด simulator กับ monitor ใน Terminal' : 'Seed 8 hours of history here to explore OEE. Continuous telemetry and detection still require the simulator and monitor in local terminals.'}</p></div><Link to="/#start-guide">{lang === 'th' ? 'วิธีรัน' : 'Run guide'}</Link></div>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl lg:text-2xl font-semibold text-slate-900 tracking-tight flex items-center gap-2">
            <Cpu className="w-6 h-6 text-blue-700" />
            <span>{t.operations.pageTitle}</span>
          </h1>
          <p className="text-sm sm:text-sm text-slate-600 font-sans mt-0.5">
            {t.operations.pageSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchLogs}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-50 hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 text-sm font-sans font-medium transition-all cursor-pointer"
            title="Refresh logs from database"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.operations.btnRefreshLogs}</span>
          </button>
          <button
            onClick={() => setIsResetModalOpen(true)}
            disabled={logs.length === 0 && !loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-sm font-sans font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs"
            title="Clear and reset execution audit logs"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-700" />
            <span>{t.operations.btnResetLogs}</span>
          </button>
        </div>
      </div>

      {/* Grid: ETL Action Trigger & Infrastructure Status (Balanced Layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* ETL Pipeline Trigger Box */}
        <div className="lg:col-span-2 glass-panel rounded-lg p-6 flex flex-col justify-between space-y-4">
          <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-lg bg-[#e2e8f0] border border-slate-300 text-blue-900 shadow-xs">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {t.operations.cardEtlTitle}
                </h2>
                <p className="text-sm text-slate-600 font-sans">
                  {t.operations.cardEtlSubtitle}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 flex-shrink-0 flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={handleSeedHistory}
                disabled={seedingHistory || etlRunning}
                className="h-10 flex items-center justify-center gap-1.5 px-4 rounded-full bg-[#edf1f6] hover:bg-[#e2e8f0] border border-slate-300 text-blue-900 font-semibold text-sm shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                title="Populate 8 hours of historical telemetry & compute OEE"
              >
                {seedingHistory ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                )}
                <span>{seedingHistory ? (lang === 'th' ? 'กำลังสร้างประวัติ...' : 'Creating history...') : (lang === 'th' ? 'สร้างประวัติจำลอง 8 ชั่วโมง' : 'Create 8-hour demo history')}</span>
              </button>
              <button
                type="button"
                onClick={handleTriggerEtl}
                disabled={etlRunning || seedingHistory}
                className="primary-button disabled:opacity-50"
              >
                {etlRunning ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>{etlRunning ? t.operations.btnExecutingEtl : t.operations.btnTriggerEtl}</span>
              </button>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-600 leading-relaxed font-sans">
            <p>{t.operations.etlExplainer}</p>
          </div>

          {/* Feedback Result Alert */}
          {etlResult && (
            <div className={`p-3.5 rounded-lg border text-sm font-sans flex items-center justify-between  ${
              etlResult.success
                ? 'bg-slate-50 border-slate-200 text-blue-700'
                : 'bg-red-50 border-red-500/40 text-red-700'
            }`}>
              <div className="flex items-center gap-2.5">
                {etlResult.success ? (
                  <CheckCircle2 className="w-4.5 h-4.5 text-blue-700 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4.5 h-4.5 text-red-700 flex-shrink-0" />
                )}
                <span>{etlResult.message}</span>
              </div>
              <button onClick={() => setEtlResult(null)} className="font-semibold opacity-60 hover:opacity-100 px-1.5 cursor-pointer">✕</button>
            </div>
          )}

          {/* Reset Feedback Alert */}
          {resetResult && (
            <div className={`p-3.5 rounded-lg border text-sm font-sans flex items-center justify-between  ${
              resetResult.success
                ? 'bg-slate-50 border-slate-200 text-blue-700'
                : 'bg-red-50 border-red-500/40 text-red-700'
            }`}>
              <div className="flex items-center gap-2.5">
                {resetResult.success ? (
                  <CheckCircle2 className="w-4.5 h-4.5 text-blue-700 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-4.5 h-4.5 text-red-700 flex-shrink-0" />
                )}
                <span>{resetResult.message}</span>
              </div>
              <button onClick={() => setResetResult(null)} className="font-semibold opacity-60 hover:opacity-100 px-1.5 cursor-pointer">✕</button>
            </div>
          )}
        </div>

        {/* Guidance for users choosing a data operation. */}
        <div className="glass-panel rounded-lg p-6 flex flex-col justify-between space-y-3.5">
          <div className="flex items-center space-x-2.5 text-slate-900 font-semibold text-sm">
            <Database className="w-4 h-4 text-blue-800" />
            <span>{lang === 'th' ? 'ควรเลือกใช้งานแบบใด' : 'Which action should I use?'}</span>
          </div>
          <div className="space-y-4 text-sm text-slate-600">
            <div><h3 className="font-semibold text-blue-800">{lang === 'th' ? 'ต้องการทดลองดูรายงาน' : 'To explore a sample report'}</h3><p>{lang === 'th' ? 'เลือก “สร้างประวัติจำลอง 8 ชั่วโมง” ระบบจะสร้างข้อมูลและคำนวณ OEE ให้ การกดซ้ำจะเพิ่มข้อมูลอีกชุด' : 'Choose “Create 8-hour demo history”. Data is added and OEE calculated. Repeating this adds more data.'}</p></div>
            <div><h3 className="font-semibold text-blue-800">{lang === 'th' ? 'มีข้อมูลเครื่องจักรอยู่แล้ว' : 'If machine data already exists'}</h3><p>{lang === 'th' ? 'เลือก “คำนวณ OEE” เพื่ออัปเดตผลสรุป แล้วเปิดหน้าวิเคราะห์ OEE' : 'Choose “Calculate OEE” to update the summary, then open OEE analytics.'}</p></div>
            <Link className="text-link" to="/analytics">{lang === 'th' ? 'ไปยังรายงาน OEE' : 'Open OEE report'}</Link>
          </div>
        </div>
      </div>

      {/* Execution Logs Audit Trail Table */}
      <div className="glass-panel rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 tracking-tight">
              {t.operations.logsSectionTitle}
            </h2>
            <p className="text-sm text-slate-500 font-sans">
              {t.operations.logsSectionSubtitle}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-sans text-slate-700 bg-[#e2e8f0] px-3 py-1 rounded-full border border-slate-300 shadow-xs">
              {t.operations.recentRunsCount(logs.length)}
            </span>
            {logs.length > 0 && (
              <button
                onClick={() => setIsResetModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-sm font-sans font-medium transition-all cursor-pointer shadow-xs"
                title="Clear logs from database table"
              >
                <Trash2 className="w-3 h-3 text-rose-700" />
                <span>{t.operations.btnResetLogs}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg bg-slate-50">
          <table className="w-full text-left border-collapse text-sm font-sans">
            <thead>
              <tr className="bg-slate-50 text-slate-600 tracking-normal border-b border-slate-200">
                <th className="py-3 px-3.5">{t.operations.colLogId}</th>
                <th className="py-3 px-3.5">{t.operations.colPipeline}</th>
                <th className="py-3 px-3.5">{t.operations.colStartTime}</th>
                <th className="py-3 px-3.5">{t.operations.colEndTime}</th>
                <th className="py-3 px-3.5">{t.operations.colStatus}</th>
                <th className="py-3 px-3.5 text-right">{t.operations.colRowsUpserted}</th>
                <th className="py-3 px-3.5">{t.operations.colErrorDetails}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500 italic">
                    {loading ? t.operations.loadingLogs : t.operations.noLogs}
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.log_id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3.5 font-semibold text-slate-800">
                      #{log.log_id}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600 font-semibold">
                      {log.pipeline_name}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600">
                      {new Date(log.start_time).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600">
                      {log.end_time ? new Date(log.end_time).toLocaleTimeString() : '—'}
                    </td>
                    <td className="py-2.5 px-3.5">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-sm font-semibold ${
                        log.status === 'SUCCESS'
                          ? 'bg-slate-50 text-blue-700 border border-slate-200'
                          : 'bg-red-50 text-red-700 border border-red-500/40'
                      }`}>
                        {log.status === 'SUCCESS' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <AlertCircle className="w-3 h-3" />
                        )}
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-semibold text-blue-700">
                      {log.rows_processed}
                    </td>
                    <td className="py-2.5 px-3.5 text-slate-600">
                      {log.error_message ? (
                        <span className="text-red-700 font-semibold">{log.error_message}</span>
                      ) : (
                        <span className="text-slate-600">{lang === 'th' ? 'ไม่มี' : 'None'}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Terminal CLI Runbook Reference */}
      <details className="glass-panel rounded-lg p-6 space-y-4">
        <summary className="text-blue-800 font-medium text-base">{t.operations.runbookTitle}</summary>
        <p className="text-sm text-slate-600 font-sans">
          {t.operations.runbookSubtitle}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {runbookCommands.map((item) => {
            const isCopied = copiedCmd === item.id;
            return (
              <div
                key={item.id}
                className="p-4 rounded-lg bg-slate-50 hover:bg-slate-50 border border-slate-200 hover:border-slate-200 transition-all shadow-none space-y-3 group"
              >
                {/* Title & Desc */}
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-blue-700 flex-shrink-0" />
                    <span className="text-sm font-semibold text-slate-900 tracking-wide">{item.title}</span>
                  </div>
                  <p className="text-sm text-slate-600 font-sans leading-relaxed pl-5.5">
                    {item.desc}
                  </p>
                </div>

                {/* Code Snippet Box with Inline Copy Button */}
                <div className="flex items-center justify-between gap-2 p-2 px-3 rounded-lg bg-slate-50 border border-slate-200 group-hover:border-slate-200 transition-all">
                  <div className="flex items-center gap-2 overflow-x-auto text-sm font-sans text-blue-700 select-all">
                    <span className="text-slate-500 select-none font-semibold">$</span>
                    <span>{item.cmd}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(item.cmd, item.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-sm font-sans font-medium transition-all cursor-pointer flex-shrink-0 ${
                      isCopied
                        ? 'bg-slate-50 text-blue-700 border border-slate-200 shadow-none'
                        : 'bg-slate-50 hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200'
                    }`}
                    title="Copy command to clipboard"
                  >
                    {isCopied ? <Check className="w-3 h-3 text-blue-700" /> : <Copy className="w-3 h-3" />}
                    <span>{isCopied ? t.common.copied : t.common.copy}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </details>

      {/* Confirmation Modal for Reset Logs */}
      {isResetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div role="dialog" aria-modal="true" aria-label={t.operations.confirmResetTitle} className="bg-[#f4f6f9] border border-slate-300 rounded-xl w-full max-w-md p-6 shadow-2xl flex flex-col space-y-5">
            <div className="flex items-start space-x-3.5">
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-300 text-rose-700 flex-shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-slate-900 tracking-tight">
                  {t.operations.confirmResetTitle}
                </h3>
                <p className="text-sm text-slate-600 font-sans leading-relaxed">
                  {t.operations.confirmResetDesc}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#e8edf4] border border-slate-300 text-sm font-sans text-slate-700 space-y-1.5">
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'ข้อมูลที่จะล้าง' : 'Data to clear'}</span>
                <span className="font-semibold">{lang === 'th' ? 'ประวัติการประมวลผลทั้งหมด' : 'All processing history'}</span>
              </div>
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'รายการที่แสดงในขณะนี้' : 'Entries currently displayed'}</span>
                <span className="font-semibold">{logs.length}</span>
              </div>
              <div className="flex justify-between">
                <span>{lang === 'th' ? 'หลังล้างประวัติ' : 'After clearing'}</span>
                <span className="font-semibold">{lang === 'th' ? 'เริ่มหมายเลขรายการใหม่ที่ 1' : 'Entry numbering restarts at 1'}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                disabled={resetting}
                className="px-4 py-2 rounded-lg bg-[#e2e8f0] hover:bg-[#d8e0eb] border border-slate-300 text-slate-700 hover:text-slate-900 text-sm font-sans font-medium transition-all cursor-pointer shadow-xs"
              >
                {t.operations.btnCancel}
              </button>
              <button
                type="button"
                onClick={handleResetLogs}
                disabled={resetting}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-sans font-semibold shadow-sm transition-all cursor-pointer"
              >
                {resetting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>{resetting ? t.operations.loadingLogs : t.operations.btnConfirmReset}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
