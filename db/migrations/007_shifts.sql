CREATE TABLE IF NOT EXISTS shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pos_id text NOT NULL,
  store_id text NOT NULL,
  opened_by text NOT NULL,
  opened_at timestamptz DEFAULT now(),
  opening_cash_cents bigint NOT NULL DEFAULT 0,
  closed_by text,
  closed_at timestamptz,
  closing_cash_declared_cents bigint,
  expected_cash_cents bigint NOT NULL DEFAULT 0,
  diff_cents bigint NOT NULL DEFAULT 0,
  cash_in_total_cents bigint NOT NULL DEFAULT 0,
  cash_out_total_cents bigint NOT NULL DEFAULT 0,
  cash_sales_total_cents bigint NOT NULL DEFAULT 0,
  card_sales_total_cents bigint NOT NULL DEFAULT 0,
  mixed_sales_total_cents bigint NOT NULL DEFAULT 0,
  refunds_cash_total_cents bigint NOT NULL DEFAULT 0,
  refunds_card_total_cents bigint NOT NULL DEFAULT 0,
  status text NOT NULL
);

CREATE TABLE IF NOT EXISTS cash_moves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id uuid REFERENCES shifts(id),
  type text NOT NULL,
  amount_cents bigint NOT NULL,
  reason text,
  created_by text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shifts_pos_status ON shifts(pos_id, status);
CREATE INDEX IF NOT EXISTS idx_cash_moves_shift ON cash_moves(shift_id);
