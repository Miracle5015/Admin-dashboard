import React, { useState, useEffect } from "react";
import { WebhookLog } from "../types";
import { Zap, RotateCcw, AlertTriangle, ArrowRight, Eye, Play, Sparkles } from "lucide-react";

interface WebhookHistoryProps {
  logs: WebhookLog[];
  loading: boolean;
  onRefresh: () => void;
  onClear: () => void;
  triggerWebhookDirectly: (rowId: string, payload: any) => Promise<boolean>;
}

export default function WebhookHistory({
  logs,
  loading,
  onRefresh,
  onClear,
  triggerWebhookDirectly,
}: WebhookHistoryProps) {
  const [selectedLog, setSelectedLog] = useState<WebhookLog | null>(null);
  const [testWebhookUrl, setTestWebhookUrl] = useState("");
  const [testPayload, setTestPayload] = useState(
    JSON.stringify({ event: "manual_test", first_name: "John", last_name: "Doe", phone_number: "+1(555)111-2222" }, null, 2)
  );
  const [isTestTriggering, setIsTestTriggering] = useState(false);
  const [testResponse, setTestResponse] = useState<string | null>(null);

  // Set default test URL when logs change
  useEffect(() => {
    if (logs.length > 0 && !testWebhookUrl) {
      setTestWebhookUrl(logs[0].webhookUrl);
    }
  }, [logs]);

  const handleTestTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testWebhookUrl) return;
    try {
      setIsTestTriggering(true);
      setTestResponse(null);
      let parsedPayload = {};
      try {
        parsedPayload = JSON.parse(testPayload);
      } catch (err) {
        throw new Error("Invalid payload JSON. Please verify syntax.");
      }

      const res = await fetch("/api/n8n/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: testWebhookUrl,
          rowId: "manual-test",
          payload: parsedPayload,
        }),
      });

      const responseData = await res.json();
      if (responseData.success) {
        setTestResponse(`Status ${responseData.statusCode}: ${responseData.response}`);
      } else {
        setTestResponse(`Error: ${responseData.error || responseData.response || "Failed"}`);
      }
      onRefresh();
    } catch (err: any) {
      setTestResponse(`Failed to dispatch: ${err.message}`);
    } finally {
      setIsTestTriggering(false);
    }
  };

  return (
    <div id="webhook-automation-panel" className="bg-white rounded-2xl shadow-xs border border-slate-100 overflow-hidden mb-6 grid grid-cols-1 lg:grid-cols-12">
      {/* Logger Section */}
      <div className="lg:col-span-7 p-6 border-r border-slate-100 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                <Zap size={18} />
              </span>
              <div>
                <h4 className="font-display font-bold text-slate-800 text-lg">
                  n8n Automation Webhooks
                </h4>
                <p className="text-slate-400 text-xs">
                  Real-time log stream of triggered automation events
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                id="webhook-log-refresh"
                onClick={onRefresh}
                disabled={loading}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg border border-slate-200 hover:bg-slate-50 transition pointer"
              >
                <RotateCcw size={14} className={loading ? "animate-spin" : ""} />
              </button>
              <button
                id="webhook-log-clear"
                onClick={onClear}
                className="text-slate-500 hover:text-red-600 px-2.5 py-1 text-xs border border-slate-200 rounded-lg hover:bg-red-50 transition pointer"
              >
                Clear History
              </button>
            </div>
          </div>

          <div className="max-h-[300px] overflow-y-auto space-y-2.5 pr-1">
            {logs.length === 0 ? (
              <div className="py-12 text-center text-slate-400 flex flex-col items-center justify-center">
                <Sparkles size={28} className="text-slate-300 mb-2 animate-pulse" />
                <p className="text-sm">No automation runs recorded yet</p>
                <p className="text-xs text-slate-400 max-w-xs mt-1">
                  Trigger an automation for a user in the table below to see real-time performance logs here.
                </p>
              </div>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  onClick={() => setSelectedLog(selectedLog?.id === log.id ? null : log)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all duration-150 relative ${
                    selectedLog?.id === log.id
                      ? "border-slate-800 bg-slate-50/50 shadow-xs"
                      : "border-slate-100 bg-slate-50/20 hover:border-slate-200 hover:bg-slate-50/50"
                  }`}
                >
                  <div className="flex items-center justify-between pointer-events-none">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          log.status === "success" ? "bg-emerald-500" : "bg-rose-500"
                        }`}
                      ></span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-slate-700">
                            ID: {log.rowId}
                          </span>
                          <ArrowRight size={10} className="text-slate-300" />
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium">
                            Status {log.statusCode || "ERR"}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5 truncate max-w-[280px]">
                          {log.webhookUrl}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block font-mono">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      <span className="text-[10px] text-slate-500 font-medium hover:underline inline-flex items-center gap-0.5 mt-0.5">
                        <Eye size={10} /> View response
                      </span>
                    </div>
                  </div>

                  {selectedLog?.id === log.id && (
                    <div className="mt-3 pt-3 border-t border-slate-200/60 text-xs font-mono select-text" onClick={(e) => e.stopPropagation()}>
                      <div className="mb-2">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">Payload Dispatched:</span>
                        <pre className="bg-slate-900 text-slate-100 p-2.5 rounded-lg text-[11px] overflow-x-auto max-h-[140px] mt-1">
                          {JSON.stringify(log.payload, null, 2)}
                        </pre>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">n8n Response Back:</span>
                        <pre className={`p-2.5 rounded-lg text-[11px] overflow-x-auto max-h-[100px] mt-1 ${
                          log.status === "success" ? "bg-emerald-950 text-emerald-300 border border-emerald-800" : "bg-rose-950 text-rose-300 border border-rose-800"
                        }`}>
                          {log.response || "(No response body returned)"}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {logs.length > 0 && (
          <div className="pt-4 border-t border-slate-100 mt-4 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Logged automatically from server actions</span>
            <span>Total: {logs.length} runs</span>
          </div>
        )}
      </div>

      {/* Webhook Test Playground */}
      <div className="lg:col-span-5 p-6 bg-slate-50/50 flex flex-col justify-between">
        <form onSubmit={handleTestTrigger} className="flex flex-col h-full justify-between gap-3">
          <div>
            <h4 className="font-display font-medium text-slate-800 text-base mb-1 flex items-center gap-1.5">
              <Zap size={16} className="text-amber-500" />
              Automation Playground
            </h4>
            <p className="text-slate-500 text-xs mb-4">
              Send ad-hoc test payloads directly to your n8n workflow
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Target Webservice/Webhook URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://n8n.your-domain.com/webhook/..."
                  value={testWebhookUrl}
                  onChange={(e) => setTestWebhookUrl(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  JSON Payload
                </label>
                <textarea
                  required
                  rows={4}
                  value={testPayload}
                  onChange={(e) => setTestPayload(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg p-3 text-xs font-mono focus:ring-1 focus:ring-slate-900 focus:border-slate-900 outline-hidden placeholder:text-slate-300"
                ></textarea>
              </div>
            </div>
          </div>

          <div className="mt-4">
            {testResponse && (
              <div className="mb-3 p-3 bg-slate-100 border border-slate-200 rounded-lg text-[11px] font-mono whitespace-pre-wrap break-all max-h-[100px] overflow-y-auto">
                <span className="font-bold block text-[9px] uppercase text-slate-400 mb-0.5">Response Log:</span>
                {testResponse}
              </div>
            )}

            <button
              id="webhook-test-submit-btn"
              type="submit"
              disabled={isTestTriggering || !testWebhookUrl}
              className="w-full bg-amber-500 text-amber-950 font-semibold text-xs py-2 px-4 rounded-xl flex items-center justify-center gap-1.5 hover:bg-amber-400 transition-all pointer disabled:bg-slate-200 disabled:text-slate-400"
            >
              {isTestTriggering ? (
                <>
                  <RotateCcw size={14} className="animate-spin" />
                  Sending Webhook...
                </>
              ) : (
                <>
                  <Play size={13} fill="currentColor" />
                  Dispatch Test Webhook
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
