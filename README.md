# LamPOS

## Local run (Stage 0)

1) Install deps
```
npm install
```

2) Set env
```
copy apps\api\.env.example apps\api\.env
```

3) Run migrations + seeds (requires psql)
```
$env:DATABASE_URL="postgres://lampos:lampos@localhost:5432/lampos";
$env:REDIS_URL="redis://localhost:6379";
npm run db:migrate
npm run db:seed
```

If `psql` is not installed, scripts will use `docker-compose` with the local Postgres container.

4) Start API
```
npm run dev
```

Healthcheck:
- `GET http://localhost:3000/health`
