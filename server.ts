import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { createClient } from "@supabase/supabase-js";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // In-memory logs of triggers
  interface WebhookLog {
    id: string;
    timestamp: string;
    rowId: string;
    webhookUrl: string;
    payload: any;
    status: "success" | "failed";
    statusCode: number | null;
    response: string;
  }
  
  const n8nLogs: WebhookLog[] = [];

  const CONFIG_PATH = path.join(process.cwd(), "server_config.json");

  interface DashboardConfig {
    supabaseUrl: string;
    supabaseAnonKey: string;
    supabaseServiceKey: string;
    tableName: string;
    n8nWebhookUrl: string;
  }

  function loadConfig(): DashboardConfig {
    let config: DashboardConfig = {
      supabaseUrl: process.env.SUPABASE_URL || "",
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY || "",
      supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
      tableName: process.env.SUPABASE_TABLE_NAME || "users",
      n8nWebhookUrl: process.env.N8N_WEBHOOK_URL || "",
    };

    try {
      if (fs.existsSync(CONFIG_PATH)) {
        const saved = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
        config = { ...config, ...saved };
      }
    } catch (err) {
      console.error("Error reading server_config.json:", err);
    }
    return config;
  }

  function saveConfig(config: Partial<DashboardConfig>) {
    const current = loadConfig();
    const updated = { ...current, ...config };
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(updated, null, 2), "utf-8");
    return updated;
  }

  let activeSupabaseClient: any = null;
  let lastConfigHash = "";

  function getSupabaseClient(config: DashboardConfig) {
    const url = config.supabaseUrl;
    const key = config.supabaseServiceKey || config.supabaseAnonKey;
    if (!url || !key) {
      throw new Error("Supabase URL and API Key are not configured yet. Set them in Settings.");
    }
    const configHash = `${url}:${key}`;
    if (activeSupabaseClient && lastConfigHash === configHash) {
      return activeSupabaseClient;
    }
    activeSupabaseClient = createClient(url, key, {
      auth: {
        persistSession: false
      }
    });
    lastConfigHash = configHash;
    return activeSupabaseClient;
  }

  // --- API Endpoints ---

  app.get("/api/config", (req, res) => {
    const config = loadConfig();
    res.json({
      supabaseUrl: config.supabaseUrl,
      tableName: config.tableName,
      n8nWebhookUrl: config.n8nWebhookUrl,
      hasAnonKey: !!config.supabaseAnonKey,
      hasServiceKey: !!config.supabaseServiceKey,
    });
  });

  app.post("/api/config", (req, res) => {
    try {
      const { supabaseUrl, supabaseAnonKey, supabaseServiceKey, tableName, n8nWebhookUrl } = req.body;
      const updated = saveConfig({
        supabaseUrl,
        supabaseAnonKey,
        supabaseServiceKey,
        tableName,
        n8nWebhookUrl,
      });
      res.json({
        success: true,
        config: {
          supabaseUrl: updated.supabaseUrl,
          tableName: updated.tableName,
          n8nWebhookUrl: updated.n8nWebhookUrl,
          hasAnonKey: !!updated.supabaseAnonKey,
          hasServiceKey: !!updated.supabaseServiceKey,
        }
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || String(err) });
    }
  });

  app.get("/api/data", async (req, res) => {
    try {
      const config = loadConfig();
      const supabase = getSupabaseClient(config);
      const tableName = config.tableName || "users";

      let { data, error } = await supabase.from(tableName).select("*").order("created_at", { ascending: false });
      if (error) {
        const retry = await supabase.from(tableName).select("*");
        if (retry.error) throw retry.error;
        data = retry.data;
      }

      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || String(err) });
    }
  });

  app.post("/api/data", async (req, res) => {
    try {
      const config = loadConfig();
      const supabase = getSupabaseClient(config);
      const tableName = config.tableName || "users";

      const { data, error } = await supabase.from(tableName).insert([req.body]).select();
      if (error) throw error;

      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || String(err) });
    }
  });

  app.patch("/api/data/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const config = loadConfig();
      const supabase = getSupabaseClient(config);
      const tableName = config.tableName || "users";

      const { data, error } = await supabase.from(tableName).update(req.body).eq("id", id).select();
      if (error) throw error;

      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || String(err) });
    }
  });

  app.delete("/api/data/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const config = loadConfig();
      const supabase = getSupabaseClient(config);
      const tableName = config.tableName || "users";

      const { error } = await supabase.from(tableName).delete().eq("id", id);
      if (error) throw error;

      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || String(err) });
    }
  });

  app.get("/api/n8n/logs", (req, res) => {
    res.json({ success: true, logs: n8nLogs });
  });

  app.post("/api/n8n/logs/clear", (req, res) => {
    n8nLogs.length = 0;
    res.json({ success: true });
  });

  app.post("/api/n8n/trigger", async (req, res) => {
    const config = loadConfig();
    const webhookUrl = req.body.webhookUrl || config.n8nWebhookUrl;
    const { rowId, payload } = req.body;

    if (!webhookUrl) {
      return res.status(400).json({ success: false, error: "n8n Webhook URL is not configured." });
    }

    const logEntry: WebhookLog = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: new Date().toISOString(),
      rowId: rowId || "manual",
      webhookUrl,
      payload,
      status: "failed",
      statusCode: null,
      response: ""
    };

    try {
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const responseText = await response.text();
      logEntry.statusCode = response.status;
      logEntry.response = responseText;

      if (response.ok) {
        logEntry.status = "success";
        n8nLogs.unshift(logEntry);
        res.json({ success: true, statusCode: response.status, response: responseText });
      } else {
        logEntry.status = "failed";
        n8nLogs.unshift(logEntry);
        res.json({ success: false, statusCode: response.status, response: responseText });
      }
    } catch (err: any) {
      logEntry.status = "failed";
      logEntry.response = err.message || String(err);
      n8nLogs.unshift(logEntry);
      res.status(500).json({ success: false, error: err.message || String(err) });
    }
  });

  app.post("/api/data/mock-generate", async (req, res) => {
    try {
      const config = loadConfig();
      const supabase = getSupabaseClient(config);
      const tableName = config.tableName || "users";

      const mocks = [
        { first_name: "Austin", last_name: "Power", "phone number": "+15125551234", phone_number: "+15125551234", date_of_birth: "1967-05-26", price: 99.99 },
        { first_name: "Sarah", last_name: "Connor", "phone number": "+12135559876", phone_number: "+12135559876", date_of_birth: "1965-11-10", price: 249.50 },
        { first_name: "Sherlock", last_name: "Holmes", "phone number": "+447911123456", phone_number: "+447911123456", date_of_birth: "1854-01-06", price: 1250.00 }
      ];

      let insertedCount = 0;
      let lastErr: any = null;

      for (const mock of mocks) {
        // First try inserting as-is
        const { error } = await supabase.from(tableName).insert([mock]);
        if (error) {
          lastErr = error;
          // Fallback: build a pruned object based on common schema issues
          const pruned: any = { first_name: mock.first_name, last_name: mock.last_name };
          if (error.message && error.message.includes("phone_number")) {
            pruned["phone number"] = mock["phone number"];
          } else {
            pruned.phone_number = mock.phone_number;
          }
          const retry = await supabase.from(tableName).insert([pruned]);
          if (retry.error) {
            // Last-ditch: try without phone
            const simple = { first_name: mock.first_name, last_name: mock.last_name };
            const retrySimple = await supabase.from(tableName).insert([simple]);
            if (!retrySimple.error) {
              insertedCount++;
            } else {
              lastErr = retrySimple.error;
            }
          } else {
            insertedCount++;
          }
        } else {
          insertedCount++;
        }
      }

      if (insertedCount === 0 && lastErr) {
        throw lastErr;
      }

      res.json({ success: true, message: `Successfully generated ${insertedCount} test entries!` });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || String(err) });
    }
  });

  // --- Vite & Production Asset Serving ---

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
