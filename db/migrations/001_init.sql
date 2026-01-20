CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id),
  name text NOT NULL,
  address text,
  timezone text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE registers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid REFERENCES locations(id),
  name text NOT NULL,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid REFERENCES locations(id),
  role text NOT NULL,
  name text NOT NULL,
  phone text,
  pin_hash text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid REFERENCES locations(id),
  name text NOT NULL,
  sort_order int DEFAULT 0
);

CREATE TABLE items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES categories(id),
  sku text,
  name text NOT NULL,
  price numeric(10,2) NOT NULL,
  active boolean DEFAULT true
);

CREATE INDEX idx_users_location ON users(location_id);
CREATE INDEX idx_categories_location ON categories(location_id);
CREATE INDEX idx_items_category ON items(category_id);
