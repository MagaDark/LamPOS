# LamPOS — OpenAPI Codegen (TypeScript)

## Требования
- Node.js 18+
- `OPENAPI.yaml` в корне репозитория

## Быстрая генерация
```
npx openapi-typescript OPENAPI.yaml -o generated/api-types.ts
npx openapi-typescript-codegen --input OPENAPI.yaml --output generated/api-client --client fetch
```

## Артефакты
- `generated/api-types.ts` — типы DTO
- `generated/api-client` — клиент для фронта/интеграций

## Примечания
- Генерацию стоит запускать при каждом изменении API.
- Для CI можно добавить отдельный шаг `codegen`.
