DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'total_amount' AND data_type <> 'bigint'
  ) THEN
    ALTER TABLE orders
      ALTER COLUMN total_amount TYPE bigint USING ROUND(total_amount * 100)::bigint,
      ALTER COLUMN paid_amount TYPE bigint USING ROUND(paid_amount * 100)::bigint,
      ALTER COLUMN due_amount TYPE bigint USING ROUND(due_amount * 100)::bigint;

    ALTER TABLE orders
      ALTER COLUMN total_amount SET DEFAULT 0,
      ALTER COLUMN paid_amount SET DEFAULT 0,
      ALTER COLUMN due_amount SET DEFAULT 0;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_items' AND column_name = 'unit_price' AND data_type <> 'bigint'
  ) THEN
    ALTER TABLE order_items
      ALTER COLUMN unit_price TYPE bigint USING ROUND(unit_price * 100)::bigint;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'order_item_modifiers' AND column_name = 'price_delta' AND data_type <> 'bigint'
  ) THEN
    ALTER TABLE order_item_modifiers
      ALTER COLUMN price_delta TYPE bigint USING ROUND(price_delta * 100)::bigint;
  END IF;
END $$;
