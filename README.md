# 自動記帳與個人資產追蹤系統（Local 資產呈現版）

目前已完成 **第一階段：個人資產呈現（Backend API + SQLite + Web SPA）** 的本機可執行版本，暫不包含日常記帳與 CI/CD。

## 本機啟動方式

在專案根目錄執行一鍵啟動腳本：

```powershell
.\start-local.ps1
```

或分別啟動前後端：

1. **後端 API（FastAPI + SQLite）**：
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```
2. **Web 前端（React + Vite）**：
   ```powershell
   cd web
   npm run dev
   ```

開啟瀏覽器前往 `http://localhost:5173`，使用預設開發 Token `local-dev-token-change-me`（已在登入畫面預填）即可檢視資產總覽。
