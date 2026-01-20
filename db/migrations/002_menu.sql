CREATE TABLE IF NOT EXISTS modifier_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid REFERENCES locations(id),
  name text NOT NULL,
  required boolean DEFAULT false,
  min_select int DEFAULT 0,
  max_select int DEFAULT 1,
  multi_select boolean DEFAULT false
);

CREATE TABLE IF NOT EXISTS modifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid REFERENCES modifier_groups(id),
  name text NOT NULL,
  price_delta numeric(10,2) DEFAULT 0,
  is_default boolean DEFAULT false
);

CREATE TABLE IF NOT EXISTS product_modifier_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES items(id),
  group_id uuid REFERENCES modifier_groups(id)
);

ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS is_hidden boolean DEFAULT false;

ALTER TABLE items
  ADD COLUMN IF NOT EXISTS type text DEFAULT 'ITEM',
  ADD COLUMN IF NOT EXISTS vat numeric(10,2),
  ADD COLUMN IF NOT EXISTS is_hidden boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS station text,
  ADD COLUMN IF NOT EXISTS print_group text;

CREATE INDEX IF NOT EXISTS idx_items_hidden ON items(is_hidden);
CREATE INDEX IF NOT EXISTS idx_items_type ON items(type);
CREATE INDEX IF NOT EXISTS idx_modifiers_group ON modifiers(group_id);
CREATE INDEX IF NOT EXISTS idx_product_modifier_groups_product ON product_modifier_groups(product_id);
