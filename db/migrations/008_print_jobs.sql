CREATE TABLE IF NOT EXISTS print_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id text NOT NULL,
  pos_id text NOT NULL,
  order_id uuid REFERENCES orders(id),
  type text NOT NULL,
  station text,
  print_group text,
  printer_id text,
  payload jsonb NOT NULL,
  status text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 5,
  next_retry_at timestamptz,
  last_error text,
  idempotency_key text NOT NULL,
  idempotency_scope text NOT NULL,
  locked_at timestamptz,
  locked_by text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_print_jobs_status_pos ON print_jobs(status, pos_id);
CREATE INDEX IF NOT EXISTS idx_print_jobs_next_retry ON print_jobs(next_retry_at);
CREATE INDEX IF NOT EXISTS idx_print_jobs_order ON print_jobs(order_id);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_print_jobs_idem ON print_jobs(pos_id, idempotency_scope, idempotency_key);
