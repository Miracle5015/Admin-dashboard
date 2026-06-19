import React, { useState, useEffect } from "react";
import { DashboardConfig } from "../types";
import { Settings, Check, AlertCircle, HelpCircle, Key, Server, Copy, ExternalLink, RefreshCw } from "lucide-react";

interface CredentialsSettingsProps {
  config: DashboardConfig | null;
  loading: boolean;
  onSaveConfig: (newConfig: Partial<DashboardConfig>) => Promise<boolean>;
  onRefreshConfig: () => void;
  onGenerateMocks: () => Promise<void>;
  generatingMocks: boolean;
}

export default function CredentialsSettings({
  config,
  loading,
  onSaveConfig,
  onRefreshConfig,
  onGenerateMocks,
  generatingMocks,
}: CredentialsSettingsProps) {
  const [supabaseUrl, setSupabaseUrl] = useState("");
  const [supabaseAnonKey, setSupabaseAnonKey] = useState("");
  const [supabaseServiceKey, setSupabaseServiceKey] = useState("");
  const [tableName, setTableName] = useState("users");
  const [n8nWebhookUrl, setN8nWebhookUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [showConfigTips, setShowConfigTips] = useState(false);

  useEffect(() => {
    if (config) {
      setSupabaseUrl(config.supabaseUrl || "");
      setTableName(config.tableName || "users");
      setN8nWebhookUrl(config.n8nWebhookUrl || "");
    }
  }, [config]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveStatus("idle");
    setErrorMessage("");

    try {
      const payload: Partial<DashboardConfig> = {
        supabaseUrl,
        tableName,
        n8nWebhookUrl,
      };

      if (supabaseAnonKey.trim()) {
        payload.supabaseAnonKey = supabaseAnonKey;
      }
      if (supabaseServiceKey.trim()) {
        payload.supabaseServiceKey = supabaseServiceKey;
      }

      const success = await onSaveConfig(payload);
      if (success) {
        setSaveStatus("success");
        setSupabaseAnonKey(""); // clear inputs after save
        setSupabaseServiceKey("");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } else {
        setSaveStatus("error");
        setErrorMessage("Failed to save credentials to server_config.json.");
      }
    } catch (err: any) {
      setSaveStatus("error");
      setErrorMessage(err.message || "An unexpected error occurred.");
    } finally {
      setIsSaving(false);
    }
  };

  const sqlSnippet = `
-- Create standard test table named "${tableName || "users"}"
CREATE TABLE IF NOT EXISTS public."${tableName || "users"}" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz DEFAULT now(),
  first_name text DEFAULT NULL,
  last_name text DEFAULT NULL,
  phone_number text DEFAULT NULL, -- standard or
  "phone number" text DEFAULT NULL -- exact match for user schema
);

-- Enable full read/write permission without restrictive auth logic during testing
ALTER TABLE public."${tableName || "users"}" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read-write for prototype" ON public."${tableName || "users"}"
  FOR ALL USING (true) WITH CHECK (true);
`;

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert("SQL script copied! Run this inside your Supabase SQL Editor.");
  };

  const isConfigured = !!config?.supabaseUrl && (config?.hasAnonKey || config?.hasServiceKey);

  return (
    <div id="credentials-settings-panel" className="bg-white rounded-2xl shadow-xs border border-slate-100 overflow-hidden mb-6">
      <div className="p-5 border-b border-slate-50 flex items-center justify-between bg-slate-50/20">
        <div className="flex items-center gap-2">
          <span className="p-2 bg-slate-100 text-slate-800 rounded-lg">
            <Settings size={18} />
          </span>
          <div>
            <h4 className="font-display font-bold text-slate-800 text-lg">
              Integration & Database Settings
            </h4>
            <p className="text-slate-400 text-xs">
              Configure Supabase Database integration and n8n webhook targets
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
              isConfigured
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isConfigured ? "bg-emerald-500" : "bg-amber-500"}`} />
            {isConfigured ? "Connected" : "Requires Configuration"}
          </span>
          <button
            onClick={onRefreshConfig}
            disabled={loading}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Form panel */}
        <div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supabase Project URL
              </label>
              <input
                type="url"
                required
                placeholder="https://xyz.supabase.co"
                value={supabaseUrl}
                onChange={(e) => setSupabaseUrl(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-mono"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Supabase Table Name</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="users"
                  value={tableName}
                  onChange={(e) => setTableName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  n8n Webhook Target URL
                </label>
                <input
                  type="url"
                  placeholder="https://your-n8n.com/webhook/..."
                  value={n8nWebhookUrl}
                  onChange={(e) => setN8nWebhookUrl(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1 text-slate-600">
                  <Key size={12} className="text-slate-400" />
                  <span>Service Role ID Key (Recommended)</span>
                </label>
                <input
                  type="password"
                  placeholder={config?.hasServiceKey ? "•••••••••••• (Saved)" : "Enter service_role key"}
                  value={supabaseServiceKey}
                  onChange={(e) => setSupabaseServiceKey(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-mono"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Bypasses RLS locks automatically for backend admin operations.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1 text-slate-600">
                  <Key size={12} className="text-slate-400" />
                  <span>Public Anon Key (Or Alternative)</span>
                </label>
                <input
                  type="password"
                  placeholder={config?.hasAnonKey ? "•••••••••••• (Saved)" : "Enter anon key"}
                  value={supabaseAnonKey}
                  onChange={(e) => setSupabaseAnonKey(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:bg-white rounded-xl px-3 py-2 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-mono"
                />
                <span className="text-[10px] text-slate-400 mt-0.5 block">
                  Slower/restricted access depending on your RLS schema rules.
                </span>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between gap-4">
              <div className="flex-1">
                {saveStatus === "success" && (
                  <p className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                    <Check size={14} /> Credentials validated and stored successfully!
                  </p>
                )}
                {saveStatus === "error" && (
                  <p className="text-xs text-rose-600 font-medium flex items-center gap-1">
                    <AlertCircle size={14} /> {errorMessage}
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  id="generate-mocks-btn"
                  onClick={onGenerateMocks}
                  disabled={generatingMocks || !isConfigured}
                  className="px-3.5 py-2 border border-violet-200 text-violet-700 bg-violet-50/50 hover:bg-violet-50 hover:border-violet-300 disabled:bg-slate-50 disabled:text-slate-300 disabled:border-slate-200 transition text-xs font-semibold rounded-xl flex items-center gap-1.5 pointer"
                >
                  {generatingMocks ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      Creating Rows...
                    </>
                  ) : (
                    <>
                      <Server size={13} />
                      Generate Test Records
                    </>
                  )}
                </button>

                <button
                  id="settings-submit-btn"
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-slate-950 hover:bg-slate-800 text-white transition text-xs font-semibold rounded-xl pointer disabled:bg-slate-300"
                >
                  {isSaving ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Informative Step-by-Step guides */}
        <div className="bg-slate-50 p-5 rounded-2xl flex flex-col justify-between">
          <div>
            <h5 className="font-display font-medium text-slate-800 text-sm mb-3 flex items-center gap-1">
              <HelpCircle size={16} className="text-slate-500" />
              Quickstart Integration Blueprint
            </h5>
            
            <div className="space-y-3.5 text-xs text-slate-600">
              <div className="flex gap-2.5">
                <span className="w-5 h-5 bg-sky-100 text-sky-800 font-bold rounded-full flex items-center justify-center shrink-0">1</span>
                <p>
                  Create a table in your Supabase project (refer to table schema below). Copy/run the SQL code directly into your Supabase SQL Editor.
                </p>
              </div>

              <div className="flex gap-2.5">
                <span className="w-5 h-5 bg-teal-100 text-teal-800 font-bold rounded-full flex items-center justify-center shrink-0">2</span>
                <p>
                  Copy the project **API URL** and **service_role key** from your Supabase Dashboard under *Settings → API*.
                </p>
              </div>

              <div className="flex gap-2.5">
                <span className="w-5 h-5 bg-indigo-100 text-indigo-800 font-bold rounded-full flex items-center justify-center shrink-0">3</span>
                <p>
                  Configure your n8n automation and set up a **Webhook Trigger** node. Connect it as the Webhook Target URL in the settings form, then select rows in the dashboard and press **Automate** to push live data!
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Supabase Table setup Script</span>
              <button
                type="button"
                onClick={() => copyToClipboard(sqlSnippet)}
                className="text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1 cursor-pointer pointer"
              >
                <Copy size={12} /> Copy SQL script
              </button>
            </div>
            <pre className="bg-slate-900 text-slate-300 p-2.5 rounded-lg text-[10px] font-mono overflow-x-auto max-h-[140px]">
              {sqlSnippet}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
