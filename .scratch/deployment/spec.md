# Spec: 雲端部署與基礎設施架構 (Deployment & Infrastructure)

本規格定義「自動記帳與個人資產追蹤系統」於 GCP `e2-micro` 免費層 VM 的部署拓樸、資安憑證管理、HTTPS 路由、備份與更新流程。

---

## 1. 目標與限制

- **低成本單體部署**：所有後端服務與資料儲存運行於單台 GCP `e2-micro`（1GB RAM），零額外資料庫或訊息佇列費用。
- **前後端分離託管**：Web 前端（React + Vite）於本機或 CI 預先編譯為靜態檔，VM 上不執行 Node.js 建置。
- **機密不落地**：正式環境嚴禁於 VM 磁碟存放明文 `.env` 檔案，統一透過 GCP Secret Manager 於容器啟動時載入記憶體。
- **雙端共用 HTTPS 入口**：同時服務瀏覽器 Web SPA 與外部行動網路中的 Android App（上報 **Payment Notification** 與查詢 **Total Assets** / **Transaction**）。

---

## 2. 雲端前置資源

### 2.1 DuckDNS 子網域
- 申請一組免費子網域（如 `<app>.duckdns.org`）並取得 DuckDNS Token。
- VM 透過 `crontab`（每 5 分鐘）或輕量 sidecar 呼叫 DuckDNS 更新 API，確保外部 IP 變動時自動同步。

### 2.2 GCP VM (`e2-micro`)
- **區域**：免費層適用區域（`us-west1` / `us-central1` / `us-east1`）。
- **作業系統與磁碟**：Ubuntu LTS、30GB 標準持久化磁碟。
- **Swap 設定**：建立 **2GB Swap**，避免每月同時下載解密多份銀行對帳單 PDF 時因記憶體尖峰發生 OOM。
- **防火牆規則（VPC Firewall）**：
  - 入站僅開放 TCP `80`、`443`（Caddy ACME 憑證驗證與 HTTPS 流量）及限制來源 IP 的 SSH `22`。
  - 後端 FastAPI port（`8000`）僅綁定於 Docker 內部網路，不對公網暴露。

### 2.3 GCP Service Account & Secret Manager
- 建立 VM 專屬最小權限 Service Account，僅授予 `roles/secretmanager.secretAccessor`（讀取權限，無修改權）。
- 預期存放之 Secrets：
  1. `APP_API_TOKEN`：Web 登入與 Android App 連線共用的 Bearer Token（單人專用）。
  2. `ID_NUMBER`：身分證字號（僅用於每月解密銀行電子綜合對帳單 PDF）。
  3. `GMAIL_OAUTH_JSON`：Google OAuth 憑證與 `refresh_token`（涵蓋 `gmail.readonly` 與 `drive.file`）。
  4. `BACKUP_PASSWORD`：每日 SQLite 異地備份檔案加密密碼。
  5. `DUCKDNS_TOKEN`：更新 DuckDNS IP 用 Token。

---

## 3. 容器編排架構（Docker Compose）

VM 上運行兩個常駐容器：

```text
Web / Android App
       │ HTTPS (443)
       ▼
┌─────────────────────────────────────┐
│ caddy (Reverse Proxy + Static Host) │
│  - /api/*  ──▶ backend:8000         │
│  - /*      ──▶ /srv/web/dist/       │
│                (SPA fallback)       │
└─────────────────────────────────────┘
       │ Docker internal network
       ▼
┌─────────────────────────────────────┐
│ backend (Python 3.11 + FastAPI)     │
│  - Uvicorn (1 worker)               │
│  - APScheduler (排程與備份)          │
│  - SQLite Volume (/data/ledger.db)  │
└─────────────────────────────────────┘
```

### 3.1 `caddy` 容器
- 自動向 Let's Encrypt 申請與續期 `<app>.duckdns.org` TLS 憑證。
- `/api/*` 反向代理至 `backend:8000`。
- 其餘路徑託管 `/srv/web/dist/` 靜態資源，並設定 `try_files {path} /index.html` 支援 React SPA 前端路由。

### 3.2 `backend` 容器
- Image 基於 `python:3.11-slim`，僅安裝後端執行所需依賴（FastAPI、Uvicorn、APScheduler、PDF 解析、Google API Client 等）。
- 單一 Uvicorn worker 運行（預估常駐記憶體 80～150 MB）。
- 掛載宿主机持久化目錄至 `/data`，存放 `ledger.db` 與暫存處理檔（PDF 解密後僅於記憶體或處理完即刪除，不長期留存明文 PDF）。

---

## 4. 憑證載入與本地開發切換

- **正式環境（VM）**：後端啟動時偵測 `USE_GCP_SECRET_MANAGER=true`，透過 VM Metadata 取得 Service Account 憑證並呼叫 Secret Manager API，將機密載入程式記憶體設定物件中。
- **本機開發環境**：`USE_GCP_SECRET_MANAGER=false` 時，改由本機未追蹤的 `.env` 讀取測試憑證（`.gitignore` 排除 `.env`、`*.db`、`*.pdf`）。

---

## 5. SQLite 持久化與 Google Drive 每日備份

- 每日排程（於台股／基金與對帳單任務結束後）執行備份流程：
  1. 使用 Python `sqlite3` Online Backup API（`.backup()`）產生一致性熱備份檔，避免複製到寫入中損毀的檔案。
  2. 以 `BACKUP_PASSWORD` 進行加密壓縮（如 AES 加密壓縮檔）。
  3. 透過 Google Drive API（`drive.file` 最小權限）上傳至專屬備份資料夾，並依保留策略清理過舊備份（例如保留近 30 天）。

---

## 6. 日常部署與更新流程

- **原則**：禁止在 1GB RAM 的 VM 上執行 `npm run build`。
- **更新步驟**（建議透過 GitHub Actions 自動化，或本機一鍵部署腳本）：
  1. 於 CI Runner 或本機執行 `npm ci && npm run build` 產出 `web/dist/`。
  2. 將最新 `backend/`、`docker-compose.yml`、`Caddyfile` 與編譯好的 `web/dist/` 同步至 VM。
  3. 於 VM 執行 `docker compose up -d --build` 完成無痛重啟。

---

## 7. 驗收標準 (Acceptance Criteria)

- [ ] 外部網路可透過 `https://<app>.duckdns.org` 開啟 React Web 介面，且瀏覽器顯示有效 HTTPS 憑證。
- [ ] `https://<app>.duckdns.org/api/v1/health` 未帶 Bearer Token 的受保護端點正確回傳 `401 Unauthorized`；帶正確 Token 可正常回應。
- [ ] VM 磁碟上無明文 `.env` 或機密檔案，`backend` 容器能成功自 GCP Secret Manager 載入設定並啟動。
- [ ] `backend` 重啟後，SQLite `/data/ledger.db` 資料完整保留。
- [ ] 手動觸發或排程執行備份後，Google Drive 專屬資料夾可看到加密備份檔且可成功解密還原。
