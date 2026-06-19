import React, { useState, useRef } from "react";
import { DatabaseRow, DashboardConfig } from "../types";
import { 
  Search, ArrowUpDown, ChevronDown, PlusCircle, Trash2, Edit2, Zap, 
  Upload, FileText, CheckCircle2, AlertCircle, X, Download, RefreshCw 
} from "lucide-react";

interface DataTableProps {
  data: DatabaseRow[];
  config: DashboardConfig | null;
  loading: boolean;
  onRefresh: () => void;
  onAddRow: (row: Omit<DatabaseRow, "id" | "created_at">) => Promise<boolean>;
  onUpdateRow: (id: string, row: Partial<DatabaseRow>) => Promise<boolean>;
  onDeleteRow: (id: string) => Promise<boolean>;
  onTriggerN8n: (rowId: string, payload: any) => Promise<boolean>;
}

export default function DataTable({
  data,
  config,
  loading,
  onRefresh,
  onAddRow,
  onUpdateRow,
  onDeleteRow,
  onTriggerN8n,
}: DataTableProps) {
  // Search & Filter
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<string>("created_at");
  const [sortAsc, setSortAsc] = useState(false);

  // Selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Add/Edit Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingRow, setEditingRow] = useState<DatabaseRow | null>(null);

  // Form states
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Automation state
  const [runningAutomationId, setRunningAutomationId] = useState<string | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);

  // CSV Importer state
  const [showCSVImporter, setShowCSVImporter] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [csvPreview, setCsvPreview] = useState<{ headers: string[]; rows: any[] } | null>(null);
  const [csvInsertStatus, setCsvInsertStatus] = useState<"idle" | "inserting" | "success" | "error">("idle");
  const [csvErrorMessage, setCsvErrorMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Open modal for Create
  const handleOpenAdd = () => {
    setFirstName("");
    setLastName("");
    setPhoneNumber("");
    setEditingRow(null);
    setShowAddModal(true);
  };

  // Open modal for Edit
  const handleOpenEdit = (row: DatabaseRow) => {
    setEditingRow(row);
    setFirstName(row.first_name || "");
    setLastName(row.last_name || "");
    const phone = row.phone_number || row["phone number"] || "";
    setPhoneNumber(phone);
    setShowAddModal(true);
  };

  // Submit Add or Edit Form
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      // Determine what phone column structure to send based on existing data attributes
      // or default to both for safety
      const rowPayload: any = {
        first_name: firstName || null,
        last_name: lastName || null,
        phone_number: phoneNumber || null,
        "phone number": phoneNumber || null,
      };

      let success = false;
      if (editingRow) {
        success = await onUpdateRow(editingRow.id, rowPayload);
      } else {
        success = await onAddRow(rowPayload);
      }

      if (success) {
        setShowAddModal(false);
        onRefresh();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Individual Entry
  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this contact registration?")) {
      const success = await onDeleteRow(id);
      if (success) {
        setSelectedIds(prev => prev.filter(selId => selId !== id));
        onRefresh();
      }
    }
  };

  // Delete Selected Bulk
  const handleDeleteSelected = async () => {
    if (confirm(`Are you sure you want to delete the ${selectedIds.length} selected entries?`)) {
      let failCount = 0;
      for (const id of selectedIds) {
        const success = await onDeleteRow(id);
        if (!success) failCount++;
      }
      setSelectedIds([]);
      onRefresh();
      if (failCount > 0) {
        alert(`Deleted items completed. ${failCount} failed.`);
      }
    }
  };

  // Trigger n8n Automation for Single Entry
  const handleTriggerN8n = async (row: DatabaseRow) => {
    setRunningAutomationId(row.id);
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

      await onTriggerN8n(row.id, payload);
    } catch (err) {
      console.error(err);
    } finally {
      setRunningAutomationId(null);
    }
  };

  // Trigger n8n Automation for Bulk Entries
  const handleBulkTriggerN8n = async () => {
    if (selectedIds.length === 0) return;
    setBulkRunning(true);
    try {
      let succeedCount = 0;
      for (const id of selectedIds) {
        const row = data.find(r => r.id === id);
        if (row) {
          const payload = {
            event: "bulk_admin_trigger",
            source: "supabase_admin_dashboard",
            triggered_at: new Date().toISOString(),
            id: row.id,
            created_at: row.created_at,
            first_name: row.first_name,
            last_name: row.last_name,
            phone_number: row.phone_number || row["phone number"] || null,
          };
          const success = await onTriggerN8n(row.id, payload);
          if (success) succeedCount++;
        }
      }
      alert(`Automation Complete! Triggered n8n webhooks successfully for ${succeedCount}/${selectedIds.length} records.`);
    } catch (err) {
      console.error(err);
    } finally {
      setBulkRunning(false);
    }
  };

  // Multi Selection helpers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const pageIds = filteredData.map(r => r.id);
      setSelectedIds(prev => Array.from(new Set([...prev, ...pageIds])));
    } else {
      const pageIds = filteredData.map(r => r.id);
      setSelectedIds(prev => prev.filter(id => !pageIds.includes(id)));
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id]);
    } else {
      setSelectedIds(prev => prev.filter(selId => selId !== id));
    }
  };

  // Toggle Sorting column
  const requestSort = (field: string) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // CSV Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const parseAndPreviewCSV = (text: string) => {
    const lines = text.split("\n").map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) {
      alert("CSV file seems to be empty.");
      return;
    }

    // Capture header row: replace spaces, quotes and lowercase
    const commaRegex = /,(?=(?:(?:[^"]*"){2})*[^"]*$)/; // matches outside quotes
    const headersRaw = lines[0].split(commaRegex).map(h => h.replace(/^["']|["']$/g, "").trim());
    
    // Map headers dynamically so they can align with our insert structure
    const rows: any[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(commaRegex).map(v => v.replace(/^["']|["']$/g, "").trim());
      const row: any = {};
      headersRaw.forEach((h, index) => {
        row[h] = values[index] !== undefined ? values[index] : null;
      });
      rows.push(row);
    }

    setCsvPreview({ headers: headersRaw, rows });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          parseAndPreviewCSV(event.target.result as string);
        }
      };
      reader.readAsText(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          parseAndPreviewCSV(event.target.result as string);
        }
      };
      reader.readAsText(file);
    }
  };

  const executeCsvImport = async () => {
    if (!csvPreview || csvPreview.rows.length === 0) return;
    setCsvInsertStatus("inserting");
    setCsvErrorMessage("");

    try {
      let importSucceed = 0;
      let lastError = "";

      for (const row of csvPreview.rows) {
        // Find suitable fields in the row keys
        // We will match keywords: 'first', 'last', 'phone'
        const keys = Object.keys(row);
        let fn = "";
        let ln = "";
        let ph = "";

        keys.forEach(k => {
          const lk = k.toLowerCase();
          if (lk.includes("first")) fn = row[k];
          else if (lk.includes("last")) ln = row[k];
          else if (lk.includes("phone") || lk.includes("number") || lk.includes("tel")) ph = row[k];
        });

        // Insert mapped row
        const payload = {
          first_name: fn || row.first_name || null,
          last_name: ln || row.last_name || null,
          phone_number: ph || row.phone_number || row["phone number"] || null,
          "phone number": ph || row.phone_number || row["phone number"] || null,
        };

        const success = await onAddRow(payload);
        if (success) {
          importSucceed++;
        } else {
          lastError = "Row insertion failed via Supabase SDK proxy.";
        }
      }

      if (importSucceed > 0) {
        setCsvInsertStatus("success");
        setTimeout(() => {
          setShowCSVImporter(false);
          setCsvPreview(null);
          setCsvInsertStatus("idle");
          onRefresh();
        }, 2200);
      } else {
        setCsvInsertStatus("error");
        setCsvErrorMessage(lastError || "All rows failed during DB insert.");
      }
    } catch (err: any) {
      setCsvInsertStatus("error");
      setCsvErrorMessage(err.message || "Bulk creation error.");
    }
  };

  const triggerCSVDownloadSample = () => {
    const csvContent = "data:text/csv;charset=utf-8,first_name,last_name,phone_number\nJoe,Vance,+15125559871\nMary,Poppins,+14155552398\nArthur,Dent,+447911982736\n";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "sample_contacts.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Process data with Search and Frontend Sort
  const filteredData = data.filter((row) => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    const fn = (row.first_name || "").toLowerCase();
    const ln = (row.last_name || "").toLowerCase();
    const phone = (row.phone_number || row["phone number"] || "").toLowerCase();
    const id = (row.id || "").toLowerCase();
    return fn.includes(s) || ln.includes(s) || phone.includes(s) || id.includes(s);
  });

  const sortedData = [...filteredData].sort((a, b) => {
    let aVal = a[sortField];
    let bVal = b[sortField];

    // fallback for phone numbers with spaces
    if (sortField === "phone_number") {
      aVal = a.phone_number || a["phone number"] || "";
      bVal = b.phone_number || b["phone number"] || "";
    }

    if (aVal === undefined || aVal === null) aVal = "";
    if (bVal === undefined || bVal === null) bVal = "";

    if (typeof aVal === "string") {
      return sortAsc 
        ? aVal.localeCompare(bVal as string) 
        : (bVal as string).localeCompare(aVal);
    } else {
      return sortAsc 
        ? (aVal > bVal ? 1 : -1) 
        : (bVal > aVal ? 1 : -1);
    }
  });

  const isConfigured = !!config?.supabaseUrl && (config?.hasAnonKey || config?.hasServiceKey);

  return (
    <div id="data-table-container" className="bg-white rounded-2xl shadow-xs border border-slate-100 overflow-hidden mb-6">
      {/* Table Header controls */}
      <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white">
        <div className="flex flex-col md:flex-row gap-3 flex-1">
          <div className="relative max-w-sm w-full">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search size={15} />
            </span>
            <input
              type="text"
              id="row-search-input"
              placeholder="Search contacts by name, email, phone or key..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 outline-hidden tracking-normal rounded-xl focus:bg-white text-xs text-slate-700 transition"
            />
          </div>

          {selectedIds.length > 0 && (
            <div className="flex items-center gap-2 animate-fade-in">
              <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2.5 py-1.5 rounded-lg">
                {selectedIds.length} select{selectedIds.length === 1 ? "ed" : "ed"}
              </span>
              <button
                id="bulk-trigger-btn"
                onClick={handleBulkTriggerN8n}
                disabled={bulkRunning || !config?.n8nWebhookUrl}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-amber-950 text-xs font-semibold rounded-lg flex items-center gap-1 inline-flex transition pointer disabled:bg-slate-100 disabled:text-slate-400"
              >
                <Zap size={12} fill="currentColor" />
                {bulkRunning ? "Running Automations..." : "Automate selected"}
              </button>
              <button
                id="bulk-delete-btn"
                onClick={handleDeleteSelected}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg flex items-center gap-1 inline-flex transition pointer"
              >
                <Trash2 size={12} />
                Delete selected
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            id="open-csv-btn"
            onClick={() => setShowCSVImporter(!showCSVImporter)}
            className="px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition pointer"
          >
            <Upload size={13} />
            Import CSV
          </button>

          <button
            id="open-add-btn"
            disabled={!isConfigured}
            onClick={handleOpenAdd}
            className="px-4 py-2 bg-slate-950 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition pointer"
          >
            <PlusCircle size={14} />
            Add Register
          </button>
        </div>
      </div>

      {/* Interactive CSV Import Dialog */}
      {showCSVImporter && (
        <div id="csv-uploader-panel" className="p-6 bg-slate-50/50 border-b border-slate-200">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-center justify-between mb-2">
              <h5 className="font-display font-bold text-slate-800 text-sm flex items-center gap-1.5">
                <Upload size={16} className="text-slate-500" />
                Drag-and-Drop CSV Importer
              </h5>
              <button 
                onClick={() => { setShowCSVImporter(false); setCsvPreview(null); }}
                className="text-slate-400 hover:text-slate-600 rounded"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-slate-500 text-xs mb-4">
              Upload contact grids directly. The importer parses column schemas and inserts registrations cleanly to Supabase.
            </p>

            {/* Drag & Drop Canvas */}
            {!csvPreview ? (
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
                  dragActive 
                    ? "border-slate-800 bg-slate-50" 
                    : "border-slate-200 hover:border-slate-400 hover:bg-white"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={handleFileChange}
                />
                
                <div className="flex flex-col items-center justify-center gap-2">
                  <span className="p-3 bg-white border border-slate-100 rounded-2xl shadow-xs text-slate-400">
                    <FileText size={28} />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-700">
                      Drag & Drop CSV File here or <span className="text-indigo-600 hover:underline">Browse files</span>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Accepts columns: *first_name*, *last_name*, *phone_number* (.csv)
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); triggerCSVDownloadSample(); }}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-600 font-medium border border-slate-200 bg-white px-2.5 py-1 rounded-lg pointer"
                  >
                    <Download size={10} />
                    Download Sample template
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Ready to Import: <span className="text-indigo-600">{csvPreview.rows.length} rows detected</span>
                  </span>
                  <button
                    onClick={() => setCsvPreview(null)}
                    className="text-xs text-rose-500 hover:underline pointer"
                  >
                    Reset File
                  </button>
                </div>

                {/* CSV Grid Preview */}
                <div className="max-h-[160px] overflow-auto border border-slate-100 rounded mb-4">
                  <table className="w-full text-xs text-left text-slate-700">
                    <thead className="bg-slate-50 sticky top-0 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-100">
                      <tr>
                        {csvPreview.headers.map((h, index) => (
                          <th key={index} className="px-3 py-1.5">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {csvPreview.rows.slice(0, 5).map((row, rI) => (
                        <tr key={rI} className="hover:bg-slate-50/50">
                          {csvPreview.headers.map((h, cI) => (
                            <td key={cI} className="px-3 py-1 bg-white font-mono text-[11px]">
                              {String(row[h] || "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {csvPreview.rows.length > 5 && (
                  <p className="text-[10px] text-slate-400 mb-3 block italic">
                    And {csvPreview.rows.length - 5} more rows...
                  </p>
                )}

                <div className="flex items-center justify-between mt-3">
                  <div className="flex-1">
                    {csvInsertStatus === "inserting" && (
                      <p className="text-xs text-indigo-600 font-semibold flex items-center gap-1.5">
                        <RefreshCw size={13} className="animate-spin" /> Batch uploading contacts into database...
                      </p>
                    )}
                    {csvInsertStatus === "success" && (
                      <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle2 size={13} /> Grid added successfully. Sync completed!
                      </p>
                    )}
                    {csvInsertStatus === "error" && (
                      <p className="text-xs text-rose-600 font-semibold flex items-center gap-1">
                        <AlertCircle size={13} /> {csvErrorMessage}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={executeCsvImport}
                    disabled={csvInsertStatus === "inserting" || csvInsertStatus === "success"}
                    className="px-4 py-1.5 bg-slate-950 text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-xs font-semibold rounded-lg Pointer transition-all"
                  >
                    Commit {csvPreview.rows.length} rows
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Grid View */}
      <div className="overflow-x-auto w-full">
        {loading ? (
          <div className="py-24 text-center text-slate-400 flex flex-col items-center justify-center">
            <RefreshCw size={32} className="text-slate-300 mb-2 animate-spin" />
            <p className="text-sm font-medium">Fetching database records...</p>
          </div>
        ) : sortedData.length === 0 ? (
          <div id="table-zero-state" className="py-20 text-center text-slate-400 flex flex-col items-center justify-center bg-white">
            <DatabaseRowIcon size={44} className="text-slate-200 mb-2" />
            <p className="text-sm font-semibold text-slate-700">No database records discovered</p>
            {!isConfigured ? (
              <p className="text-xs text-slate-400 max-w-sm mt-1">
                Please connect your Supabase database in the **Settings panel** to synchronize registrations.
              </p>
            ) : (
              <div className="mt-3">
                <p className="text-xs text-slate-400 max-w-sm">
                  Your table is currently blank. Add manual registrations, trigger realistic test mocks, or import CSV sheets to start testing.
                </p>
              </div>
            )}
          </div>
        ) : (
          <table className="w-full text-left text-slate-600 border-collapse">
            <thead className="bg-[#f8fafc]/80 text-[#556987] font-semibold text-xs border-b border-slate-100 select-none">
              <tr>
                <th className="px-6 py-4 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={sortedData.length > 0 && sortedData.every(r => selectedIds.includes(r.id))}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="rounded border-slate-300 text-slate-950 focus:ring-slate-900 pointer"
                  />
                </th>
                <th 
                  onClick={() => requestSort("id")}
                  className="px-6 py-4 font-semibold text-xs cursor-pointer hover:bg-slate-100/50 transition-all"
                >
                  <div className="flex items-center gap-1">
                    Record ID
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th 
                  onClick={() => requestSort("first_name")}
                  className="px-6 py-4 font-semibold text-xs cursor-pointer hover:bg-slate-100/50 transition-all font-sans"
                >
                  <div className="flex items-center gap-1">
                    First Name
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th 
                  onClick={() => requestSort("last_name")}
                  className="px-6 py-4 font-semibold text-xs cursor-pointer hover:bg-slate-100/50 transition-all font-sans"
                >
                  <div className="flex items-center gap-1">
                    Last Name
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th 
                  onClick={() => requestSort("phone_number")}
                  className="px-6 py-4 font-semibold text-xs cursor-pointer hover:bg-slate-100/50 transition-all font-sans"
                >
                  <div className="flex items-center gap-1">
                    Phone Number
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th 
                  onClick={() => requestSort("created_at")}
                  className="px-6 py-4 font-semibold text-xs cursor-pointer hover:bg-slate-100/50 transition-all font-sans"
                >
                  <div className="flex items-center gap-1">
                    Created At
                    <ArrowUpDown size={12} className="text-slate-400" />
                  </div>
                </th>
                <th className="px-6 py-4 font-semibold text-xs text-right">
                  Integration Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 bg-white font-sans">
              {sortedData.map((row) => {
                const phone = row.phone_number || row["phone number"] || "";
                
                return (
                  <tr 
                    key={row.id} 
                    className={`hover:bg-slate-50/50 group transition duration-150 ${
                      selectedIds.includes(row.id) ? "bg-slate-50/30" : "bg-white"
                    }`}
                  >
                    <td className="px-6 py-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.id)}
                        onChange={(e) => handleSelectRow(row.id, e.target.checked)}
                        className="rounded border-slate-300 text-slate-950 focus:ring-slate-900 pointer"
                      />
                    </td>
                    <td className="px-6 py-3 font-mono text-[11px] text-slate-400" title={row.id}>
                      {row.id.substring(0, 8)}...{row.id.substring(row.id.length - 4)}
                    </td>
                    <td className="px-6 py-3 text-xs font-semibold text-slate-800">
                      {row.first_name || <span className="text-slate-300 italic">null</span>}
                    </td>
                    <td className="px-6 py-3 text-xs font-semibold text-slate-800">
                      {row.last_name || <span className="text-slate-300 italic">null</span>}
                    </td>
                    <td className="px-6 py-3 text-xs font-mono text-slate-600">
                      {phone || <span className="text-slate-300 italic">null</span>}
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500 font-mono">
                      {row.created_at ? new Date(row.created_at).toLocaleString() : ""}
                    </td>
                    <td className="px-6 py-3 text-xs text-right">
                      <div className="flex items-center justify-end gap-1.5 opacity-90 group-hover:opacity-100 transition-all">
                        <button
                          title="Trigger n8n automation webhook"
                          disabled={runningAutomationId === row.id || !config?.n8nWebhookUrl}
                          onClick={() => handleTriggerN8n(row)}
                          className="px-2.5 py-1.5 bg-amber-500 text-amber-950 font-semibold rounded-lg flex items-center gap-1 hover:bg-amber-400 disabled:bg-slate-100 disabled:text-slate-400 transition cursor-pointer pointer text-[10px]"
                        >
                          <Zap size={11} fill="currentColor" className={runningAutomationId === row.id ? "animate-bounce" : ""} />
                          {runningAutomationId === row.id ? "Triggering..." : "Automate"}
                        </button>
                        
                        <button
                          title="Edit register details"
                          onClick={() => handleOpenEdit(row)}
                          className="p-1.5 border border-slate-200 text-slate-400 rounded-lg bg-white hover:text-slate-800 hover:border-slate-300 cursor-pointer pointer transition"
                        >
                          <Edit2 size={12} />
                        </button>

                        <button
                          title="Delete contact record"
                          onClick={() => handleDelete(row.id)}
                          className="p-1.5 border border-rose-100 text-rose-500 rounded-lg bg-white hover:bg-rose-50 cursor-pointer pointer transition"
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

      {/* FOOTER */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-400 gap-2">
        <span>Displaying {sortedData.length} active row{sortedData.length === 1 ? "" : "s"}</span>
        <div className="flex gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Auto-Sync Status: Active
          </span>
          <span>Table: **{config?.tableName || "users"}**</span>
        </div>
      </div>

      {/* ADD / EDIT POPVAL MODAL */}
      {showAddModal && (
        <div id="add-edit-modal-backdrop" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs select-none">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden animate-fade-in mx-4">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h5 className="font-display font-bold text-slate-800 text-base">
                {editingRow ? "Modify Contact Registration" : "Create Contact Registration"}
              </h5>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  First Name
                </label>
                <input
                  type="text"
                  placeholder="Enter first name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-normal"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  placeholder="Enter last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-normal"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  placeholder="+14155551234 or direct number format"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-mono"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-500 hover:bg-slate-50 text-xs font-semibold rounded-xl pointer"
                >
                  Cancel
                </button>
                <button
                  id="submit-register-submit-btn"
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl pointer transition-all"
                >
                  {isSubmitting ? "Syncing..." : editingRow ? "Apply Changes" : "Create Record"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Simple fallback vector database icon
function DatabaseRowIcon({ size, className }: { size: number; className?: string }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M3 5c0 1.66 4 3 9 3s9-1.34 9-3-4-3-9-3-9 1.34-9 3z"/>
      <path d="M19 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
      <path d="m3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
    </svg>
  );
}
