import React, { useState, useEffect } from "react";
import { DatabaseRow, DashboardConfig } from "./types";
import { 
  Database, Zap, Settings, RefreshCw, Plus, Edit2, Trash2, 
  X, Check, AlertCircle, Play, ChevronDown, ChevronUp 
} from "lucide-react";

export default function App() {
  // Connection and database config
  const [config, setConfig] = useState<DashboardConfig | null>(null);
  const [data, setData] = useState<DatabaseRow[]>([]);

  // Loading indicator states
  const [loading, setLoading] = useState(false);
  const [triggeringRowId, setTriggeringRowId] = useState<string | null>(null);

  // Connection parameters retrieved from server environment
  const [tableName, setTableName] = useState("users");
  const [n8nWebhookUrl, setN8nWebhookUrl] = useState("");

  // Create / Update row states
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingRow, setEditingRow] = useState<DatabaseRow | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [price, setPrice] = useState("");
  const [modalSubmitting, setModalSubmitting] = useState(false);

  // Messages
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 1. Synchronize Configuration from Server
  const fetchConfig = async () => {
    try {
      const res = await fetch("/api/config");
      const result = await res.json();
      setConfig(result);
      if (result.supabaseUrl) {
        setTableName(result.tableName || "users");
        setN8nWebhookUrl(result.n8nWebhookUrl || "");
        
        // Auto-fetch database table rows if configured
        const isConfigured = result.supabaseUrl && (result.hasAnonKey || result.hasServiceKey);
        if (isConfigured) {
          fetchTableData(result.tableName || "users");
        }
      }
    } catch (err: any) {
      console.error("Config fetch failed:", err);
    }
  };

  // 2. Fetch database table registries directly through proxy
  const fetchTableData = async (targetTable?: string) => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/data");
      const result = await res.json();
      if (result.success) {
        setData(result.data || []);
      } else {
        if (config?.supabaseUrl) {
          setStatusMessage({
            type: "error",
            text: `Supabase Table connection error: ${result.error || "Unknown response structure"}`
          });
        }
      }
    } catch (err: any) {
      console.error(err);
      setStatusMessage({ type: "error", text: `Connection error: ${err.message}` });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  // 4. Create or edit row form submit operation
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalSubmitting(true);
    setStatusMessage(null);
    try {
      const payload = {
        first_name: firstName || null,
        last_name: lastName || null,
        phone_number: phoneNumber || null,
        "phone number": phoneNumber || null, // match both column naming schemes for resiliency
        date_of_birth: dateOfBirth || null,
        price: price ? parseFloat(price) : null,
      };

      const url = editingRow ? `/api/data/${editingRow.id}` : "/api/data";
      const method = editingRow ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (result.success) {
        setShowFormModal(false);
        setStatusMessage({
          type: "success",
          text: editingRow ? "Record updated successfully." : "Record created successfully."
        });
        fetchTableData(tableName);
      } else {
        setStatusMessage({
          type: "error",
          text: `Failed to commit record: ${result.error || "Supabase database error"}`
        });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err.message || "Network exception." });
    } finally {
      setModalSubmitting(false);
    }
  };

  // 5. Delete active database row
  const handleDeleteRow = async (id: string) => {
    if (!confirm("Are you sure you want to delete this database row?")) return;
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/data/${id}`, { method: "DELETE" });
      const result = await res.json();
      if (result.success) {
        setStatusMessage({ type: "success", text: "Record removed successfully." });
        fetchTableData(tableName);
      } else {
        setStatusMessage({ type: "error", text: `Delete error: ${result.error}` });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err.message || "Network error during delete." });
    }
  };

  // 6. Action n8n Automation Webhook trigger
  const handleTriggerN8n = async (row: DatabaseRow) => {
    setTriggeringRowId(row.id);
    setStatusMessage(null);
    try {
      const payload = {
        event: "admin_trigger",
        source: "supabase_admin_dashboard",
        triggered_at: new Date().toISOString(),
        id: row.id,
        created_at: row.created_at,
        first_name: row.first_name,
        last_name: row.last_name,
        phone_number: row.phone_number || row["phone number"] || null,
      };

      const res = await fetch("/api/n8n/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rowId: row.id,
          payload,
        }),
      });

      const result = await res.json();
      if (result.success) {
        setStatusMessage({
          type: "success",
          text: `Automation triggered! Status ${result.statusCode}: ${result.response || "Success"}`
        });
      } else {
        setStatusMessage({
          type: "error",
          text: `Automation failed: ${result.error || result.response || "Unresponsive target webhook"}`
        });
      }
    } catch (err: any) {
      setStatusMessage({ type: "error", text: `Automation launch failure: ${err.message}` });
    } finally {
      setTriggeringRowId(null);
    }
  };

  // Helper trigger modal to insert or edit row
  const openModalForNew = () => {
    setEditingRow(null);
    setFirstName("");
    setLastName("");
    setPhoneNumber("");
    setDateOfBirth("");
    setPrice("");
    setShowFormModal(true);
  };

  const openModalForEdit = (row: DatabaseRow) => {
    setEditingRow(row);
    setFirstName(row.first_name || "");
    setLastName(row.last_name || "");
    setPhoneNumber(row.phone_number || row["phone number"] || "");
    setDateOfBirth(row.date_of_birth || "");
    setPrice(row.price !== undefined && row.price !== null ? String(row.price) : "");
    setShowFormModal(true);
  };

  const isConfigured = !!config?.supabaseUrl && (config?.hasAnonKey || config?.hasServiceKey);

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col font-sans select-none antialiased text-[#111827]">
      {/* Top Professional Header Bar */}
      <header className="bg-white border-b border-[#e5e7eb] py-4 px-6 md:px-12 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <h1 className="font-display font-bold text-xl tracking-tight text-[#111827]">
            Admin Dashboard
          </h1>
        </div>

        {/* Minimalist Status Display */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-[#f3f4f6] px-3 py-1.5 rounded-lg border border-[#e5e7eb]">
            <span className={`w-2 h-2 rounded-full ${isConfigured ? "bg-[#10b981]" : "bg-[#f59e0b]"}`}></span>
            <span className="text-[11px] font-mono font-medium text-[#4b5563]">
              {isConfigured ? "Supabase Online" : "Configuration Needed"}
            </span>
          </div>
        </div>
      </header>

      {/* Main stage section */}
      <main className="flex-1 overflow-y-auto px-6 py-6 md:px-12 md:py-8 max-w-7xl mx-auto w-full">
        
        {/* Status Alerts and Notifications */}
        {statusMessage && (
          <div 
            id="global-toast-notification" 
            className={`p-4 rounded-xl mb-6 flex items-start gap-3 border transition-all duration-150 shadow-xs animate-fade-in ${
              statusMessage.type === "success" 
                ? "bg-[#ecfdf5] border-[#a7f3d0] text-[#065f46]" 
                : "bg-[#fef2f2] border-[#fca5a5] text-[#991b1b]"
            }`}
          >
            {statusMessage.type === "success" ? (
              <Check size={18} className="shrink-0 text-[#10b981] mt-0.5" />
            ) : (
              <AlertCircle size={18} className="shrink-0 text-[#ef4444] mt-0.5" />
            )}
            <div className="flex-1 text-xs font-medium leading-relaxed">
              {statusMessage.text}
            </div>
            <button 
              onClick={() => setStatusMessage(null)}
              className="text-current opacity-60 hover:opacity-100 font-bold text-xs pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* 2. Database Registries & Main Action Controls area */}
        <div className="bg-white border border-[#e5e7eb] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-6 py-5 border-b border-[#e5e7eb] flex items-center justify-between bg-white">
            <div className="flex items-center gap-2">
              <Database size={16} className="text-[#4b5563]" />
              <h2 className="font-display font-semibold text-sm text-[#111827]">
                Supabase Table Data Grid
              </h2>
              {data.length > 0 && (
                <span className="bg-[#f3f4f6] text-[#4b5563] font-mono text-[11px] font-semibold px-2 py-0.5 rounded-full border border-[#e5e7eb]">
                  {data.length} records available
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                disabled={loading || !isConfigured}
                onClick={() => fetchTableData(tableName)}
                className="p-1.5 border border-[#e5e7eb] hover:bg-[#f9fafb] rounded-lg text-[#4b5563] disabled:opacity-40 transition cursor-pointer pointer"
                title="Refresh rows"
              >
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              </button>

              <button
                disabled={!isConfigured}
                onClick={openModalForNew}
                className="px-3.5 py-1.5 bg-[#111827] hover:bg-[#1f2937] text-white text-xs font-bold rounded-lg flex items-center gap-1 transition disabled:opacity-40 cursor-pointer pointer"
              >
                <Plus size={13} />
                Create Register
              </button>
            </div>
          </div>

          <div className="overflow-x-auto w-full">
            {loading ? (
              <div className="py-20 text-center text-[#4b5563] flex flex-col items-center justify-center bg-white">
                <RefreshCw size={24} className="text-[#9ca3af] mb-2 animate-spin" />
                <p className="text-xs font-medium">Fetching real-time records from your table...</p>
              </div>
            ) : data.length === 0 ? (
              <div id="empty-state" className="py-20 px-6 text-center text-[#9ca3af] flex flex-col items-center justify-center bg-white">
                <Database size={32} className="text-[#d1d5db] mb-2" />
                <p className="text-sm font-semibold text-[#111827]">No records discovered in table</p>
                {!isConfigured ? (
                  <p className="text-xs text-[#6b7280] max-w-sm mt-1">
                    Please key in your credentials inside the Integration Settings panel to query your database.
                  </p>
                ) : (
                  <p className="text-xs text-[#6b7280] max-w-sm mt-1">
                    Your database table is connected but empty. Press the "Create Register" button to add rows.
                  </p>
                )}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f9fafb] text-[#4b5563] border-b border-[#e5e7eb]">
                  <tr>
                    <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wider">ID</th>
                    <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wider">Date Created</th>
                    <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wider font-sans">First Name</th>
                    <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wider font-sans">Last Name</th>
                    <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wider font-sans">Phone Number</th>
                    <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wider font-sans">Date of Birth</th>
                    <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wider font-sans">Price</th>
                    <th className="px-6 py-3 font-semibold text-xs uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e7eb] text-sm text-[#374151] bg-white">
                  {data.map((row) => {
                    const phone = row.phone_number || row["phone number"] || "";
                    return (
                      <tr key={row.id} className="hover:bg-[#f9fafb]/50 transition duration-150">
                        <td className="px-6 py-3.5 font-mono text-xs text-[#9ca3af]" title={row.id}>
                          {row.id.substring(0, 8)}...{row.id.substring(row.id.length - 4)}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-[#6b7280] font-mono">
                          {row.created_at ? new Date(row.created_at).toLocaleString() : ""}
                        </td>
                        <td className="px-6 py-3.5 font-medium text-[#111827]">
                          {row.first_name || <span className="text-slate-300 italic font-mono text-xs">null</span>}
                        </td>
                        <td className="px-6 py-3.5 font-medium text-[#111827]">
                          {row.last_name || <span className="text-slate-300 italic font-mono text-xs">null</span>}
                        </td>
                        <td className="px-6 py-3.5 font-mono text-xs text-[#374151]">
                          {phone || <span className="text-slate-300 italic font-mono text-xs">null</span>}
                        </td>
                        <td className="px-6 py-3.5 font-mono text-xs text-[#374151]">
                          {row.date_of_birth || <span className="text-slate-300 italic font-mono text-xs">null</span>}
                        </td>
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold text-emerald-600">
                          {row.price !== undefined && row.price !== null ? (
                            `$${Number(row.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          ) : (
                            <span className="text-slate-300 italic font-mono text-xs">null</span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              disabled={triggeringRowId === row.id || !n8nWebhookUrl}
                              onClick={() => handleTriggerN8n(row)}
                              className="px-2.5 py-1.5 bg-[#f59e0b] hover:bg-[#d97706] disabled:bg-[#d1d5db] disabled:text-[#9ca3af] disabled:hover:bg-[#d1d5db] text-[#111827] font-semibold text-[10px] rounded-md flex items-center gap-1 transition cursor-pointer pointer"
                              title={n8nWebhookUrl ? "Send register to n8n webhook campaign" : "Configure n8n webhook URL first"}
                            >
                              <Play size={10} fill="currentColor" className={triggeringRowId === row.id ? "animate-ping" : ""} />
                              {triggeringRowId === row.id ? "Sending..." : "Automate"}
                            </button>

                            <button
                              onClick={() => openModalForEdit(row)}
                              className="p-1.5 border border-[#e5e7eb] text-[#6b7280] hover:text-[#111827] hover:border-[#9ca3af] bg-white rounded-md transition cursor-pointer pointer"
                              title="Modify register"
                            >
                              <Edit2 size={12} />
                            </button>

                            <button
                              onClick={() => handleDeleteRow(row.id)}
                              className="p-1.5 border border-[#fca5a5] text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer pointer"
                              title="Delete record"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>

      {/* POPUP RECORD DIALOG */}
      {showFormModal && (
        <div id="row-form-modal" className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/40 backdrop-blur-xs select-none">
          <div className="bg-white rounded-2xl border border-[#e5e7eb] shadow-lg max-w-sm w-full overflow-hidden mx-4 animate-fade-in">
            <div className="p-5 border-b border-[#e5e7eb] flex items-center justify-between bg-[#f9fafb]">
              <h5 className="font-display font-semibold text-[#111827] text-sm">
                {editingRow ? "Modify Database Record" : "Create New Record"}
              </h5>
              <button 
                onClick={() => setShowFormModal(false)}
                className="text-[#9ca3af] hover:text-[#4b5563] cursor-pointer pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 space-y-4 font-sans text-xs">
              <div>
                <label className="block font-bold uppercase text-[#4b5563] mb-1">
                  First Name
                </label>
                <input
                  type="text"
                  placeholder="Enter first name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full bg-[#f9fafb] border border-[#d1d5db] focus:bg-white rounded-lg px-3 py-1.5 text-xs outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-[#4b5563] mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  placeholder="Enter last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full bg-[#f9fafb] border border-[#d1d5db] focus:bg-white rounded-lg px-3 py-1.5 text-xs outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-[#4b5563] mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. +14155551234"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full bg-[#f9fafb] border border-[#d1d5db] focus:bg-white rounded-lg px-3 py-1.5 text-xs outline-hidden font-mono"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-[#4b5563] mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full bg-[#f9fafb] border border-[#d1d5db] focus:bg-white rounded-lg px-3 py-1.5 text-xs outline-hidden font-mono text-[#111827]"
                />
              </div>

              <div>
                <label className="block font-bold uppercase text-[#4b5563] mb-1">
                  Price ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="e.g. 19.99"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full bg-[#f9fafb] border border-[#d1d5db] focus:bg-white rounded-lg px-3 py-1.5 text-xs outline-hidden font-mono text-[#111827]"
                />
              </div>

              <div className="pt-4 border-t border-[#e5e7eb] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-1.5 border border-[#d1d5db] text-[#4b5563] hover:bg-[#f9fafb] rounded-lg cursor-pointer pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="px-4 py-1.5 bg-[#111827] hover:bg-[#1f2937] text-white font-bold rounded-lg cursor-pointer pointer whitespace-nowrap"
                >
                  {modalSubmitting ? "Processing..." : editingRow ? "Apply Changes" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
