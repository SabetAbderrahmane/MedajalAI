import React, { useState } from "react";
import { Download, FileText, Loader2, RefreshCw } from "lucide-react";
import { authFetch } from "../lib/api";

interface ReportsProps { theme: "dark" | "light" }

export default function Reports({ theme }: ReportsProps) {
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isDark = theme === "dark";
  const c = {
    bg: isDark ? "bg-[#09090B]" : "bg-gray-50",
    card: isDark ? "bg-[#18181B] border-[#27272A]" : "bg-white border-gray-200 shadow-sm",
    input: isDark ? "bg-[#09090B] border-[#27272A] text-white" : "bg-gray-50 border-gray-200 text-gray-900",
    text: isDark ? "text-[#FAFAFA]" : "text-gray-900",
    sub: isDark ? "text-[#A1A1AA]" : "text-gray-500",
    muted: isDark ? "text-[#71717A]" : "text-gray-400",
  };

  async function loadReport() {
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await authFetch(`/api/reports/monthly?year=${year}&month=${month}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || "Failed to generate report");
      setReport(data);
    } catch (err: any) {
      setError(err.message || "Failed to generate report");
    } finally {
      setLoading(false);
    }
  }

  async function exportPdf() {
    setExporting(true);
    setError("");
    setSuccess("");
    try {
      const res = await authFetch(`/api/reports/export/pdf?year=${year}&month=${month}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || data.error || "Failed to export PDF");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `medajal-report-${year}-${String(month).padStart(2, "0")}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      setSuccess("PDF export generated.");
    } catch (err: any) {
      setError(err.message || "Failed to export PDF");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className={`flex-1 overflow-y-auto px-6 py-6 ${c.bg}`}>
      <div className="space-y-5">
        <div>
          <h1 className={`text-2xl font-bold ${c.text}`}>Reports</h1>
          <p className={`text-sm mt-1 ${c.sub}`}>Generate monthly summaries and export a PDF for thesis demo evidence.</p>
        </div>

        <div className={`${c.card} border rounded-2xl p-5`}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className={`text-xs font-medium ${c.sub} block mb-1.5`}>Year</label>
              <input value={year} onChange={e => setYear(e.target.value)} className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:border-blue-500 ${c.input}`} />
            </div>
            <div>
              <label className={`text-xs font-medium ${c.sub} block mb-1.5`}>Month</label>
              <input value={month} onChange={e => setMonth(e.target.value)} type="number" min="1" max="12" className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:border-blue-500 ${c.input}`} />
            </div>
            <button onClick={loadReport} disabled={loading} className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-all disabled:opacity-50 cursor-pointer border-none">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Generate
            </button>
            <button onClick={exportPdf} disabled={exporting} className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium rounded-lg transition-all disabled:opacity-50 cursor-pointer border-none">
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Export PDF
            </button>
          </div>
          {error && <p className="text-sm text-red-400 mt-4">{error}</p>}
          {success && <p className="text-sm text-emerald-400 mt-4">{success}</p>}
        </div>

        <div className={`${c.card} border rounded-2xl p-5`}>
          {!report ? (
            <div className={`flex flex-col items-center justify-center py-12 ${c.muted}`}>
              <FileText className="w-10 h-10 mb-3 opacity-40" />
              <p className="text-sm">Generate a monthly report to preview it here.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className={`text-sm font-semibold ${c.text}`}>Monthly Report</h2>
                <span className={`text-xs ${c.muted}`}>{report.period_start} to {report.period_end}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {Object.entries(report.summary || {}).map(([key, value]) => (
                  <div key={key} className={`${isDark ? "bg-[#27272A]/30 border-[#27272A]" : "bg-gray-50 border-gray-100"} border rounded-xl p-3`}>
                    <p className={`text-xs ${c.muted}`}>{key.replace(/_/g, " ")}</p>
                    <p className={`text-lg font-semibold ${c.text}`}>{String(value)}</p>
                  </div>
                ))}
              </div>
              <div>
                <h3 className={`text-xs font-semibold uppercase tracking-wider mb-2 ${c.muted}`}>Recommendations</h3>
                {(report.recommendations || []).slice(0, 5).map((item: any) => (
                  <p key={item.id} className={`text-sm mb-1 ${c.sub}`}>{item.title}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
