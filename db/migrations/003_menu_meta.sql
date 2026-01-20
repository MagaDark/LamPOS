CREATE TABLE IF NOT EXISTS menu_meta (
  key text PRIMARY KEY,
  version int NOT NULL DEFAULT 1,
  updated_at timestamptz DEFAULT now()
);

INSERT INTO menu_meta (key, version)
VALUES ('global', 1)
ON CONFLICT (key) DO NOTHING;
