INSERT INTO tenants (name)
SELECT 'LamPOS'
WHERE NOT EXISTS (SELECT 1 FROM tenants);

INSERT INTO locations (tenant_id, name, address, timezone)
SELECT t.id, 'Default Store', 'Grozny', 'Europe/Moscow'
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM locations);

INSERT INTO registers (location_id, name)
SELECT l.id, 'POS-1'
FROM locations l
WHERE NOT EXISTS (SELECT 1 FROM registers);

INSERT INTO categories (location_id, name, sort_order, is_hidden)
SELECT l.id, 'Coffee', 1, false
FROM locations l
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Coffee');

INSERT INTO categories (location_id, name, sort_order, is_hidden)
SELECT l.id, 'Combos', 2, false
FROM locations l
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Combos');

INSERT INTO items (category_id, sku, name, price, active, type, vat, is_hidden, station, print_group)
SELECT c.id, 'LATTE-250', 'Latte 250 ml', 250, true, 'ITEM', null, false, 'bar', 'bar'
FROM categories c
WHERE c.name = 'Coffee'
  AND NOT EXISTS (SELECT 1 FROM items WHERE name = 'Latte 250 ml');

INSERT INTO items (category_id, sku, name, price, active, type, vat, is_hidden, station, print_group)
SELECT c.id, 'AMER-250', 'Americano 250 ml', 220, true, 'ITEM', null, false, 'bar', 'bar'
FROM categories c
WHERE c.name = 'Coffee'
  AND NOT EXISTS (SELECT 1 FROM items WHERE name = 'Americano 250 ml');

INSERT INTO items (category_id, sku, name, price, active, type, vat, is_hidden, station, print_group)
SELECT c.id, 'CAP-250', 'Cappuccino 250 ml', 240, true, 'ITEM', null, false, 'bar', 'bar'
FROM categories c
WHERE c.name = 'Coffee'
  AND NOT EXISTS (SELECT 1 FROM items WHERE name = 'Cappuccino 250 ml');

UPDATE items
SET type = 'ITEM', station = 'bar', print_group = 'bar', is_hidden = false
WHERE name IN ('Latte 250 ml', 'Americano 250 ml', 'Cappuccino 250 ml');

INSERT INTO items (category_id, sku, name, price, active, type, vat, is_hidden, station, print_group)
SELECT c.id, 'COMBO-COFFEE', 'Coffee + Dessert', 390, true, 'COMBO', null, false, 'bar', 'bar'
FROM categories c
WHERE c.name = 'Combos'
  AND NOT EXISTS (SELECT 1 FROM items WHERE name = 'Coffee + Dessert');

INSERT INTO modifier_groups (location_id, name, required, min_select, max_select, multi_select)
SELECT l.id, 'Milk', true, 1, 1, false
FROM locations l
WHERE NOT EXISTS (SELECT 1 FROM modifier_groups WHERE name = 'Milk');

INSERT INTO modifier_groups (location_id, name, required, min_select, max_select, multi_select)
SELECT l.id, 'Size', true, 1, 1, false
FROM locations l
WHERE NOT EXISTS (SELECT 1 FROM modifier_groups WHERE name = 'Size');

INSERT INTO modifier_groups (location_id, name, required, min_select, max_select, multi_select)
SELECT l.id, 'Syrup', false, 0, 2, true
FROM locations l
WHERE NOT EXISTS (SELECT 1 FROM modifier_groups WHERE name = 'Syrup');

INSERT INTO modifiers (group_id, name, price_delta, is_default)
SELECT g.id, 'Whole milk', 0, true
FROM modifier_groups g
WHERE g.name = 'Milk'
  AND NOT EXISTS (SELECT 1 FROM modifiers m WHERE m.group_id = g.id AND m.name = 'Whole milk');

INSERT INTO modifiers (group_id, name, price_delta, is_default)
SELECT g.id, 'Oat milk', 40, false
FROM modifier_groups g
WHERE g.name = 'Milk'
  AND NOT EXISTS (SELECT 1 FROM modifiers m WHERE m.group_id = g.id AND m.name = 'Oat milk');

INSERT INTO modifiers (group_id, name, price_delta, is_default)
SELECT g.id, '250 ml', 0, true
FROM modifier_groups g
WHERE g.name = 'Size'
  AND NOT EXISTS (SELECT 1 FROM modifiers m WHERE m.group_id = g.id AND m.name = '250 ml');

INSERT INTO modifiers (group_id, name, price_delta, is_default)
SELECT g.id, '350 ml', 30, false
FROM modifier_groups g
WHERE g.name = 'Size'
  AND NOT EXISTS (SELECT 1 FROM modifiers m WHERE m.group_id = g.id AND m.name = '350 ml');

INSERT INTO modifiers (group_id, name, price_delta, is_default)
SELECT g.id, 'Vanilla', 20, false
FROM modifier_groups g
WHERE g.name = 'Syrup'
  AND NOT EXISTS (SELECT 1 FROM modifiers m WHERE m.group_id = g.id AND m.name = 'Vanilla');

INSERT INTO modifiers (group_id, name, price_delta, is_default)
SELECT g.id, 'Caramel', 20, false
FROM modifier_groups g
WHERE g.name = 'Syrup'
  AND NOT EXISTS (SELECT 1 FROM modifiers m WHERE m.group_id = g.id AND m.name = 'Caramel');

INSERT INTO product_modifier_groups (product_id, group_id)
SELECT i.id, g.id
FROM items i, modifier_groups g
WHERE i.name = 'Latte 250 ml' AND g.name = 'Milk'
  AND NOT EXISTS (
    SELECT 1 FROM product_modifier_groups pmg WHERE pmg.product_id = i.id AND pmg.group_id = g.id
  );

INSERT INTO product_modifier_groups (product_id, group_id)
SELECT i.id, g.id
FROM items i, modifier_groups g
WHERE i.name = 'Latte 250 ml' AND g.name = 'Size'
  AND NOT EXISTS (
    SELECT 1 FROM product_modifier_groups pmg WHERE pmg.product_id = i.id AND pmg.group_id = g.id
  );

INSERT INTO product_modifier_groups (product_id, group_id)
SELECT i.id, g.id
FROM items i, modifier_groups g
WHERE i.name = 'Latte 250 ml' AND g.name = 'Syrup'
  AND NOT EXISTS (
    SELECT 1 FROM product_modifier_groups pmg WHERE pmg.product_id = i.id AND pmg.group_id = g.id
  );
