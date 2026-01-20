param()

$hasPsql = Get-Command psql -ErrorAction SilentlyContinue

if ($hasPsql) {
  if (-not $env:DATABASE_URL) {
    Write-Error "DATABASE_URL is not set"
    exit 1
  }
  Get-ChildItem -Path "db/migrations" -Filter "*.sql" | Sort-Object Name | ForEach-Object {
    Write-Host "Applying $($_.Name)"
    psql $env:DATABASE_URL -f $_.FullName
  }
  exit 0
}

Write-Host "psql not found. Falling back to docker-compose."
Get-ChildItem -Path "db/migrations" -Filter "*.sql" | Sort-Object Name | ForEach-Object {
  Write-Host "Applying $($_.Name)"
  Get-Content -Raw $_.FullName | docker-compose exec -T db psql -U lampos -d lampos -f -
}
