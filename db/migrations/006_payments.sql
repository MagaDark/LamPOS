CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id),
  shift_id text,
  method text NOT NULL,
  status text NOT NULL,
  amount_cents bigint NOT NULL,
  idempotency_key text NOT NULL,
  idempotency_scope text NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES orders(id),
  payment_id uuid REFERENCES payments(id),
  amount_cents bigint NOT NULL,
  reason text,
  idempotency_key text NOT NULL,
  idempotency_scope text NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_shift ON payments(shift_id);
CREATE INDEX IF NOT EXISTS idx_payments_created ON payments(created_at);
CREATE INDEX IF NOT EXISTS idx_refunds_order ON refunds(order_id);
CREATE INDEX IF NOT EXISTS idx_refunds_payment ON refunds(payment_id);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_payments_idem ON payments(order_id, idempotency_scope, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_refunds_idem ON refunds(order_id, idempotency_scope, idempotency_key);
