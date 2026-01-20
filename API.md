# LamPOS — API (MVP)

## 1. Общие правила
- Base URL: `/api/v1`
- Аутентификация: JWT access + refresh
- Версионирование: URL
- Формат: JSON
- Ошибки: единый формат
- Idempotency: заголовок `Idempotency-Key` для оплаты/печати/фискализации

### 1.1 Ошибки
```
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Permission denied",
    "details": {},
    "requestId": "req_..."
  }
}
```

### 1.2 DTO (общие)
- Money: `{ "amount": 1240.00, "currency": "RUB" }`
- Pagination: `?page=1&limit=50`
- DateTime: ISO 8601

### 1.3 Enum (MVP)
- OrderType: `DINE_IN | TAKEAWAY | PICKUP | DELIVERY`
- OrderSource: `POS | WAITER | ADMIN | API`
- OrderStatus: `DRAFT | SUBMITTED | IN_PROGRESS | READY | SERVED | CLOSED | CANCELLED | REFUNDED`
- OrderPaymentStatus: `UNPAID | PARTIALLY_PAID | PAID | REFUNDED`
- PaymentStatus: `PENDING | CAPTURED | VOIDED | REFUNDED | FAILED`
- FulfillmentStatus: `NONE | QUEUED | PREPARING | READY_FOR_PICKUP | OUT_FOR_DELIVERY | DELIVERED | FAILED`
- PaymentMethod: `CASH | CARD | MIXED`
- KdsStatus: `NEW | COOKING | DONE | CANCELLED`
- UserRole: `OWNER | MANAGER | CASHIER | BARISTA | KITCHEN`

### 1.4 Жизненный цикл заказа (правила переходов)
- DRAFT → SUBMITTED: кассир/официант, отправка в KDS.
- SUBMITTED → IN_PROGRESS/READY: кухня (KDS).
- READY → SERVED: кассир/официант.
- SERVED → CLOSED: после оплаты и выдачи.
- * → CANCELLED:
  - кассир: только DRAFT/SUBMITTED (до готовки),
  - менеджер/владелец: на любом этапе, с причиной + PIN.
- PAID → REFUNDED: менеджер/владелец, с причиной, логом, idempotency.

### 1.5 Idempotency (MVP)
- Заголовок: `Idempotency-Key`
- Scope: `orderId:endpoint` (пример: `idem:{orderId}:payments:{key}`)
- Хранение: Redis, TTL 48 часов
- Повторный запрос с тем же ключом возвращает прежний ответ
- Повтор с другим payload -> 409 CONFLICT

### 1.6 RBAC (MVP, таблица)
| Endpoint | OWNER | MANAGER | CASHIER | BARISTA | KITCHEN |
| --- | --- | --- | --- | --- | --- |
| GET /users | ✅ | ✅ | ❌ | ❌ | ❌ |
| POST /users | ✅ | ✅ | ❌ | ❌ | ❌ |
| PATCH /users/:id | ✅ | ✅ | ❌ | ❌ | ❌ |
| POST /users/:id/reset-pin | ✅ | ✅ | ❌ | ❌ | ❌ |
| GET /categories | ✅ | ✅ | ✅ | ✅ | ✅ |
| POST /categories | ✅ | ✅ | ❌ | ❌ | ❌ |
| PATCH /categories/:id | ✅ | ✅ | ❌ | ❌ | ❌ |
| GET /items | ✅ | ✅ | ✅ | ✅ | ✅ |
| POST /items | ✅ | ✅ | ❌ | ❌ | ❌ |
| PATCH /items/:id | ✅ | ✅ | ❌ | ❌ | ❌ |
| GET /modifier-groups | ✅ | ✅ | ✅ | ✅ | ✅ |
| POST /modifier-groups | ✅ | ✅ | ❌ | ❌ | ❌ |
| GET /modifiers | ✅ | ✅ | ✅ | ✅ | ✅ |
| POST /modifiers | ✅ | ✅ | ❌ | ❌ | ❌ |
| POST /items/:id/modifier-groups | ✅ | ✅ | ❌ | ❌ | ❌ |
| POST /orders | ✅ | ✅ | ✅ | ✅ | ❌ |
| GET /orders/:id | ✅ | ✅ | ✅ | ✅ | ✅ |
| PATCH /orders/:id | ✅ | ✅ | ✅ | ✅ | ❌ |
| POST /orders/:id/discount | ✅ | ✅ | ✅ (лимит) | ❌ | ❌ |
| POST /orders/:id/cancel | ✅ | ✅ | ✅ (до готовки) | ✅ (до готовки) | ❌ |
| POST /orders/:id/refund | ✅ | ✅ | ❌ | ❌ | ❌ |
| POST /payments | ✅ | ✅ | ✅ | ✅ | ❌ |
| POST /payments/mixed | ✅ | ✅ | ✅ | ✅ | ❌ |
| POST /shifts/open | ✅ | ✅ | ✅ | ❌ | ❌ |
| POST /shifts/close | ✅ | ✅ | ❌ | ❌ | ❌ |
| GET /shifts/:id | ✅ | ✅ | ✅ | ❌ | ❌ |
| POST /cash-movements | ✅ | ✅ | ✅ | ❌ | ❌ |
| GET /kds/orders | ✅ | ✅ | ❌ | ❌ | ✅ |
| POST /kds/orders/:id/status | ✅ | ✅ | ❌ | ❌ | ✅ |
| GET /reports/summary | ✅ | ✅ | ❌ | ❌ | ❌ |
| GET /reports/top-items | ✅ | ✅ | ❌ | ❌ | ❌ |
| GET /reports/payments | ✅ | ✅ | ❌ | ❌ | ❌ |
| GET /audit | ✅ | ✅ | ❌ | ❌ | ❌ |
| POST /print/jobs | ✅ | ✅ | ✅ | ✅ | ✅ |

### 1.7 Коды ошибок (MVP)
- AUTH_INVALID_CREDENTIALS (401)
- AUTH_TOKEN_EXPIRED (401)
- FORBIDDEN (403)
- NOT_FOUND (404)
- VALIDATION_ERROR (422)
- CONFLICT (409)
- IDEMPOTENCY_CONFLICT (409)
- PAYMENT_FAILED (402)
- PRINT_FAILED (502)

## 2. Auth
### POST /auth/login
Request:
```
{ "phone": "+7...", "pin": "1234" }
```
Response:
```
{ "accessToken": "...", "refreshToken": "...", "user": { "id": "...", "role": "cashier" } }
```

### POST /auth/refresh
### POST /auth/logout

DTO:
```
POST /auth/refresh
{ "refreshToken": "..." }
```

## 3. Users & Roles
### GET /users
### POST /users
### PATCH /users/:id
### POST /users/:id/reset-pin

DTO:
```
POST /users
{ "name": "Иван", "role": "cashier", "phone": "+7..." }
```
```
PATCH /users/:id
{ "name": "Иван", "role": "manager", "permissions": ["discount.override"] }
```

## 4. Menu
### GET /categories
### POST /categories
### PATCH /categories/:id
### GET /items
### POST /items
### PATCH /items/:id
### GET /modifier-groups
### POST /modifier-groups
### GET /modifiers
### POST /modifiers
### POST /items/:id/modifier-groups

DTO:
```
POST /items
{ "name": "Латте", "sku": "LATTE-250", "price": 250.00, "categoryId": "..." }
```
```
POST /modifier-groups
{ "name": "Молоко", "required": true, "minSelect": 1, "maxSelect": 1 }
```

## 5. Orders
### POST /orders
Request:
```
{
  "posId": "...",
  "storeId": "...",
  "orderType": "dine_in",
  "items": [
    {
      "productId": "...",
      "qty": 1,
      "modifiers": [{ "modifierId": "..." }]
    }
  ]
}
```

### GET /orders/:id
### PATCH /orders/:id
### POST /orders/:id/discount
### POST /orders/:id/cancel
### POST /orders/:id/refund

DTO:
```
PATCH /orders/:id
{ "items": [{ "itemId": "...", "qty": 2 }] }
```
```
POST /orders/:id/discount
{ "type": "percent", "value": 10, "reason": "промо" }
```
```
POST /orders/:id/cancel
{ "reason": "ошибка кассира", "pin": "1234" }
```
```
POST /orders/:id/refund
{ "orderItemId": "...", "amount": 250.00, "reason": "брак", "pin": "1234" }
```

## 6. Payments
### POST /payments
Request:
```
{ "orderId": "...", "method": "cash", "amount": 1240.00 }
```
### POST /payments/mixed
Request:
```
{
  "orderId": "...",
  "parts": [
    { "method": "cash", "amount": 700.00 },
    { "method": "card", "amount": 540.00 }
  ]
}
```

Idempotency:
- `Idempotency-Key` обязателен для `/payments` и `/payments/mixed`
- Повторный запрос с тем же ключом возвращает исходный результат

## 7. Shifts
### POST /shifts/open
### POST /shifts/:id/cash-in
### POST /shifts/:id/cash-out
### POST /shifts/:id/close
### GET /shifts/current?posId=...
### GET /shifts/:id

DTO:
```
POST /shifts/open
{ "posId": "...", "storeId": "...", "openingCash": 1000.00 }
```
```
POST /shifts/:id/cash-in
{ "amount": 2000.00, "reason": "размен" }
```
```
POST /shifts/:id/close
{ "closingCashDeclared": 12500.00, "pin": "1234" }
```

## 8. KDS
### GET /kds/orders
### POST /kds/orders/:id/status

DTO:
```
POST /kds/orders/:id/status
{ "status": "in_progress" }
```

## 9. Reports
### GET /reports/summary?range=day
### GET /reports/top-items?range=week
### GET /reports/payments?range=month
### GET /reports/shift/:id
### GET /reports/daily?date=YYYY-MM-DD&storeId=...

DTO:
```
GET /reports/summary?range=day
Response:
{ "revenue": 340200.00, "checks": 710, "avgCheck": 480.00 }
```

## 10. Audit
### GET /audit?from=...&to=...

## 11. Events (optional MVP)
- WebSocket/SSE: `/events`
- Типы: order.created, order.updated, kds.status

## 12. Печать (Print Agent)
### POST /print/jobs
### GET /print/jobs?status=QUEUED&posId=...
### GET /print/jobs/:id
### POST /print/jobs/:id/ack
Request:
```
{
  "storeId": "...",
  "posId": "...",
  "orderId": "...",
  "type": "KITCHEN_TICKET",
  "printGroup": "bar",
  "payload": { "items": [] }
}
```

Idempotency:
- `Idempotency-Key` обязателен
