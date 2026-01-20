# LamPOS — DB Schema (MVP)

## 1. Принципы
- PostgreSQL (рекомендуется)
- Версионирование миграций
- soft-delete для критичных сущностей
- audit_log обязателен

## 2. Сущности и связи (high-level)
- tenant (сеть/владелец) -> locations
- location -> registers, users, menu
- orders -> order_items -> modifiers
- payments связаны с orders
- shifts связаны с registers и users
- audit_log связан с users и target_id

## 2.1 ER-диаграмма (ASCII)
```
tenants 1---* locations 1---* registers
                 |
                 | 1---* users
                 | 1---* categories 1---* items *---* modifier_groups
                 |
orders 1---* order_items *---* modifiers
orders 1---* payments
orders 1---* refunds
registers 1---* shifts 1---* cash_movements
users 1---* audit_log
```

## 3. Таблицы (MVP)

### 3.1 tenants
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| name | text | название сети/компании |
| created_at | timestamptz |  |

### 3.2 locations
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| tenant_id | uuid | FK -> tenants |
| name | text | название точки |
| address | text |  |
| timezone | text |  |
| created_at | timestamptz |  |

### 3.3 registers
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| location_id | uuid | FK -> locations |
| name | text | касса/устройство |
| status | text | active/inactive |
| created_at | timestamptz |  |

### 3.4 users
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| location_id | uuid | FK -> locations |
| role | text | owner/admin/cashier/barista/kitchen |
| name | text |  |
| phone | text |  |
| pin_hash | text |  |
| created_at | timestamptz |  |

### 3.5 permissions (optional MVP)
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| user_id | uuid | FK -> users |
| key | text | permission code |
| value | boolean |  |

### 3.6 categories
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| location_id | uuid | FK -> locations |
| name | text |  |
| sort_order | int |  |

### 3.7 items
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| category_id | uuid | FK -> categories |
| sku | text |  |
| name | text |  |
| price | numeric(10,2) |  |
| active | boolean |  |

### 3.8 modifier_groups
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| location_id | uuid | FK -> locations |
| name | text |  |
| required | boolean |  |
| min_select | int |  |
| max_select | int |  |

### 3.9 modifiers
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| group_id | uuid | FK -> modifier_groups |
| name | text |  |
| price_delta | numeric(10,2) |  |

### 3.10 item_modifier_groups
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| item_id | uuid | FK -> items |
| group_id | uuid | FK -> modifier_groups |

### 3.11 combos (optional MVP)
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| location_id | uuid | FK -> locations |
| name | text |  |
| price | numeric(10,2) |  |

### 3.12 orders
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| location_id | uuid | FK -> locations |
| register_id | uuid | FK -> registers |
| user_id | uuid | FK -> users |
| order_type | text | dine_in/takeaway/delivery/pickup |
| status | text | draft/paid/cancelled/refunded |
| subtotal | numeric(10,2) |  |
| discount_total | numeric(10,2) |  |
| total | numeric(10,2) |  |
| created_at | timestamptz |  |

### 3.13 order_items
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| order_id | uuid | FK -> orders |
| item_id | uuid | FK -> items |
| name_snapshot | text |  |
| price_snapshot | numeric(10,2) |  |
| qty | numeric(10,2) |  |
| status | text | new/in_progress/ready/served |

### 3.14 order_item_modifiers
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| order_item_id | uuid | FK -> order_items |
| modifier_id | uuid | FK -> modifiers |
| name_snapshot | text |  |
| price_snapshot | numeric(10,2) |  |

### 3.15 payments
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| order_id | uuid | FK -> orders |
| method | text | cash/card/mixed |
| amount | numeric(10,2) |  |
| status | text | pending/confirmed/failed |
| created_at | timestamptz |  |

### 3.16 refunds
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| order_id | uuid | FK -> orders |
| order_item_id | uuid | FK -> order_items |
| reason | text |  |
| amount | numeric(10,2) |  |
| user_id | uuid | FK -> users |
| created_at | timestamptz |  |

### 3.17 shifts
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| location_id | uuid | FK -> locations |
| register_id | uuid | FK -> registers |
| opened_by | uuid | FK -> users |
| closed_by | uuid | FK -> users |
| opened_at | timestamptz |  |
| closed_at | timestamptz |  |
| opening_cash | numeric(10,2) |  |
| closing_cash | numeric(10,2) |  |
| status | text | open/closed |

### 3.18 cash_movements
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| shift_id | uuid | FK -> shifts |
| type | text | in/out |
| amount | numeric(10,2) |  |
| reason | text |  |
| created_at | timestamptz |  |

### 3.19 audit_log
| поле | тип | описание |
| --- | --- | --- |
| id | uuid | PK |
| user_id | uuid | FK -> users |
| action | text | discount/refund/cancel/delete/close_shift |
| target_type | text | order/order_item/shift |
| target_id | uuid |  |
| reason | text |  |
| meta | jsonb |  |
| created_at | timestamptz |  |

## 4. Индексы (MVP)
- orders(location_id, created_at)
- orders(status)
- order_items(order_id)
- payments(order_id)
- shifts(register_id, status)
- audit_log(user_id, created_at)

## 5. Миграции
- 001_init_core_tables.sql
- 002_add_modifiers.sql
- 003_add_audit_log.sql
- 004_add_indexes.sql

## 5.1 Примеры миграций (MVP)
### users + roles
```
CREATE TABLE users (
  id uuid PRIMARY KEY,
  location_id uuid REFERENCES locations(id),
  role text NOT NULL,
  name text NOT NULL,
  phone text,
  pin_hash text,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX idx_users_location ON users(location_id);
```

### orders + order_items
```
CREATE TABLE orders (
  id uuid PRIMARY KEY,
  location_id uuid REFERENCES locations(id),
  register_id uuid REFERENCES registers(id),
  user_id uuid REFERENCES users(id),
  order_type text NOT NULL,
  status text NOT NULL,
  subtotal numeric(10,2) DEFAULT 0,
  discount_total numeric(10,2) DEFAULT 0,
  total numeric(10,2) DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE order_items (
  id uuid PRIMARY KEY,
  order_id uuid REFERENCES orders(id),
  item_id uuid REFERENCES items(id),
  name_snapshot text NOT NULL,
  price_snapshot numeric(10,2) NOT NULL,
  qty numeric(10,2) NOT NULL,
  status text NOT NULL
);

CREATE INDEX idx_orders_location_created ON orders(location_id, created_at);
CREATE INDEX idx_order_items_order ON order_items(order_id);
```

### inventory + stock_moves (релиз 2)
```
CREATE TABLE inventory_items (
  id uuid PRIMARY KEY,
  location_id uuid REFERENCES locations(id),
  name text NOT NULL,
  unit text NOT NULL
);

CREATE TABLE stock_moves (
  id uuid PRIMARY KEY,
  inventory_item_id uuid REFERENCES inventory_items(id),
  location_id uuid REFERENCES locations(id),
  type text NOT NULL,
  qty numeric(10,2) NOT NULL,
  reason text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_stock_moves_item ON stock_moves(inventory_item_id);
```

## 6. Примечания
- Для offline-sync нужны версии сущностей (updated_at, version) — добавить в релизе 1.1.
- Для отчетов в MVP можно использовать SQL-агрегации без BI.
