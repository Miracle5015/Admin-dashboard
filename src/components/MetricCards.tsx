import { Database, UserCheck, Phone, RefreshCw } from "lucide-react";
import { DatabaseRow } from "../types";

interface MetricCardsProps {
  data: DatabaseRow[];
  loading: boolean;
  onRefresh: () => void;
}

export default function MetricCards({ data, loading, onRefresh }: MetricCardsProps) {
  // Calculations
  const totalEntries = data.length;
  
  const now = new Date();
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  
  const entriesToday = data.filter((row) => {
    if (!row.created_at) return false;
    const createdAtDate = new Date(row.created_at);
    return createdAtDate >= oneDayAgo;
  }).length;

  const entriesWithPhone = data.filter((row) => {
    const phone = row.phone_number || row["phone number"];
    return phone && String(phone).trim().length > 0;
  }).length;

  const phoneAccuracy = totalEntries > 0 ? Math.round((entriesWithPhone / totalEntries) * 100) : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      <div id="metric-total-card" className="bg-white p-5 rounded-2xl shadow-xs border border-slate-100 flex items-center justify-between transition hover:shadow-md">
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Total Records
          </span>
          <h3 className="text-3xl font-bold font-display text-slate-800">
            {loading ? "..." : totalEntries}
          </h3>
          <p className="text-xs text-slate-400 mt-1 font-mono">Supabase Table Sync</p>
        </div>
        <div className="p-3.5 bg-emerald-50 rounded-xl text-emerald-600">
          <Database size={24} />
        </div>
      </div>

      <div id="metric-today-card" className="bg-white p-5 rounded-2xl shadow-xs border border-slate-100 flex items-center justify-between transition hover:shadow-md">
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Last 24 Hours
          </span>
          <h3 className="text-3xl font-bold font-display text-blue-600">
            {loading ? "..." : `+${entriesToday}`}
          </h3>
          <p className="text-xs text-slate-500 mt-1">Recently created</p>
        </div>
        <div className="p-3.5 bg-blue-50 rounded-xl text-blue-600">
          <UserCheck size={24} />
        </div>
      </div>

      <div id="metric-phone-card" className="bg-white p-5 rounded-2xl shadow-xs border border-slate-100 flex items-center justify-between transition hover:shadow-md">
        <div>
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            With Phone Numbers
          </span>
          <h3 className="text-3xl font-bold font-display text-indigo-600">
            {loading ? "..." : entriesWithPhone}
          </h3>
          <p className="text-xs text-indigo-500 mt-1 font-semibold">{phoneAccuracy}% Phone coverage</p>
        </div>
        <div className="p-3.5 bg-indigo-50 rounded-xl text-indigo-600">
          <Phone size={24} />
        </div>
      </div>

      <div id="metric-control-card" className="bg-white p-5 rounded-2xl shadow-xs border border-slate-100 flex flex-col justify-between transition hover:shadow-md">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1">
          Connection Status
        </span>
        <div className="flex items-center justify-between mt-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 font-mono">
            <span className="w-2 h-2 mr-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            LIVE PROXY
          </span>
          <button
            id="refresh-all-btn"
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-950 text-white rounded-lg hover:bg-slate-800 disabled:bg-slate-300 font-sans font-medium text-xs pointer transition-all duration-150"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            Sync Now
          </button>
        </div>
        <div className="mt-2 text-[10px] text-slate-400 font-mono text-right">
          Last fetch: {new Date().toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}
