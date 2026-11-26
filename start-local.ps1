Write-Host "Starting Auto-Ledger Local Environment..." -ForegroundColor Cyan

$backendJob = Start-Process -FilePath ".\backend\.venv\Scripts\python.exe" `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000", "--reload" `
    -WorkingDirectory ".\backend" `
    -PassThru

Write-Host "Backend API started on http://127.0.0.1:8000 (PID: $($backendJob.Id))" -ForegroundColor Green

try {
    Push-Location ".\web"
    Write-Host "Starting Web Frontend on http://localhost:5173 ..." -ForegroundColor Green
    npm run dev
}
finally {
    Pop-Location
    if ($backendJob -and !$backendJob.HasExited) {
        Stop-Process -Id $backendJob.Id -Force
        Write-Host "Stopped Backend API." -ForegroundColor Yellow
    }
}
