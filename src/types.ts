export interface DashboardConfig {
  supabaseUrl: string;
  tableName: string;
  n8nWebhookUrl: string;
  hasAnonKey: boolean;
  hasServiceKey: boolean;
  supabaseAnonKey?: string;
  supabaseServiceKey?: string;
}

export interface WebhookLog {
  id: string;
  timestamp: string;
  rowId: string;
  webhookUrl: string;
  payload: any;
  status: "success" | "failed";
  statusCode: number | null;
  response: string;
}

export interface DatabaseRow {
  id: string;
  created_at: string;
  first_name?: string | null;
  last_name?: string | null;
  phone_number?: string | null;
  "phone number"?: string | null;
  date_of_birth?: string | null;
  price?: number | null;
  // Support other arbitrary columns
  [key: string]: any;
}
