# agent.md — 自動記帳與個人資產追蹤系統

本文件為「自動記帳」專案的核心脈絡與開發指南，供後續協作與 AI Agent 快速理解專案目標、架構決策與資安規範。

---

## 1. 專案目標 (Project Goal)

打造一個**個人專用的前後端分離資產追蹤與自動記帳系統**，由統一的雲端後端 API 同時服務 **Web 網頁** 與 **Android App** 兩端介面，整合以下核心功能：

1. **個人資產統計與淨值追蹤**（第一階段核心）：
   * 自動彙整 **基金市值**、**台股庫存**、**銀行存款** 與 **貸款負債**，計算總資產／淨資產並記錄歷史走勢。
   * 透過統一 API 提供 **Web 網頁** 與 **Android App** 圖形化呈現資產配置、KPI 總覽與歷史趨勢。
   * 詳細資料來源、公式與郵件／PDF 解析規則請參閱 [ASSET_CALCULATION.md](./ASSET_CALCULATION.md)。
2. **收支記帳與通知自動化**（第二階段整合）：
   * **Web 網頁**：支援手動輸入支出與收入、編輯分類／帳戶、檢視明細與審核自動匯入的紀錄。
   * **Android App**：透過系統通知監聽（`NotificationListenerService`）追蹤行動支付（LINE Pay、街口、Google 錢包等）與銀行刷卡／轉帳推播，自動上報後端完成記帳。

---

## 2. 系統架構與部署方向 (Architecture & Deployment)

考量**維護簡易性**、**費用最小化**以及**多前端共用需求**，後端維持**單體容器架構（API-First Monolith）**，並採用**前後端分離**設計：

* **部署平台**：GCP VM（例如 `e2-micro` 免費層）執行 **Docker Compose**。
* **核心元件**：
  * **Backend API Server（Python / FastAPI）**：
    * 提供統一的 RESTful JSON API（`/api/v1/*`）供 Web 與 Android App 共同讀取資產、圖表數據與操作收支記帳。
    * 提供 `/api/v1/webhooks/android-notify` 接收 Android App 上報的支付／刷卡推播通知，進行規則解析與去重。
    * **內建排程器（APScheduler）**：定時執行每日台股／基金淨值更新、每月銀行對帳單 PDF 解析與資產快照。
  * **Web Frontend（前後端分離 SPA：React + Vite）**：
    * 純靜態建置後由反向代理（Caddy / Nginx）或 FastAPI 託管，與後端完全透過 JSON API 通訊。
    * 提供資產圖形化儀表板（KPI 卡片、資產配置圖、歷史趨勢圖）、手動收支輸入、以及推播待確認紀錄審核介面。
  * **Android App（原生 Kotlin）**：
    * **資產檢視**：串接同一組 `/api/v1/*` API 顯示即時資產統計與收支明細。
    * **背景記帳**：使用 `NotificationListenerService` 過濾指定金融／支付 App 通知並上傳至後端（建議搭配本地離線重試機制，避免網路不穩漏單）。
* **資料儲存與備份**：
  * **主資料庫**：**SQLite**（存於容器持久化 Volume，零連線維運成本）。
  * **異地備份**：每日排程結束後，將 SQLite 檔案加密備份至 **Google Drive** 專屬資料夾（`drive.file` 最小權限）。
* **網域與存取安全（已定案）**：
  * 採用 **DuckDNS + Caddy**（免費公開子網域 ＋ 自動 HTTPS 憑證），VM 僅開放 80/443 Port。
  * **單人專用與 API 存取驗證**：不設多帳號註冊；Web 與 Android App 共用個人登入驗證／Bearer Token，所有 API 強制經由 HTTPS 傳輸。

---

## 3. 資安與憑證規範 (Security & Credentials)

* **絕對禁止**將任何個人機密寫死於程式碼或提交進 Git（包含但不限於：身分證字號、Gmail OAuth 憑證、銀行對帳單 PDF、個人資產數據）。
* **Gmail API 權限最小化**：
  * 僅申請唯讀權限 `https://www.googleapis.com/auth/gmail.readonly`。
  * Google Cloud Console 的 OAuth 同意畫面需設為 **In Production**，避免 `refresh_token` 每 7 天失效；短期 `access_token` 僅留存於記憶體中。
* **GCP 憑證存放原則（已定案）**：
  * 使用 **GCP Secret Manager** 搭配 VM 專屬最小權限 Service Account，於容器啟動時將機密讀入記憶體，**不在 VM 磁碟落地明文 `.env` 檔案**。

---

## 4. 資料來源摘要 (Data Sources Summary)

*(完整規格見 `ASSET_CALCULATION.md`)*

* **基金（鉅亨買基金）**：以官網「初始基準單位數」為起點，定期讀取 Gmail《交易確認單》累加單位數，並上網查詢當日最新淨值計算市值。
* **台股（永豐金證券）**：每個交易日自動讀取 Gmail《永豐金證券投資日報》（`【庫存提醒】`），直接擷取試算好的總市值與未實現損益。
* **銀行存款與負債**：每月從 Gmail 下載各銀行《電子綜合對帳單》加密 PDF，以身分證字號解密後解析結算餘額（注意中國信託 PDF 需處理 `/UNICxxxx` 字元解碼）。

---

## 5. 開發與設計原則 (Guidelines for Agents)

1. **保持簡單可維護**：後端維持單體結構與輕量套件，不引入不必要的外部相依或複雜訊息佇列；API 設計以清楚一致的 JSON Schema 為主，方便 Web 與 Android 雙端共用。
2. **DB Schema 預留擴充性**：設計資料庫時，應清楚區分「資產快照（Asset Snapshots）」、「持倉／帳戶狀態（Holdings / Accounts）」與「收支流水帳（Transactions，含來源標記 `manual` / `android_notify` 及審核狀態 `confirmed` / `pending_review`）」。
3. **解析器防呆與冪等性（Idempotency）**：Gmail 郵件、PDF 解析與 Android 推播上報皆需以唯一鍵（如 `message_id`、交易序號或通知指紋 `notification_key`）去重，避免重複計算；若行動支付與信用卡同時推播同一筆消費，應標記為待確認以免重複入帳。

---

## 6. 已定案項目與後續實作清單 (Settled Decisions & Next Steps)

* [x] **架構模式定案**：前後端分離（API-First 後端服務 ＋ Web SPA ＋ Android App 雙前端）。
* [x] **技術棧細節定案**：後端 **Python 3.11+ / FastAPI / SQLite**；Web 前端 **React + Vite**；Android App（原生 Kotlin，薄客戶端架構）。
* [x] **存取與機密方案定案**：**DuckDNS + Caddy (HTTPS) + Bearer Token**（單人專用）；機密存放於 **GCP Secret Manager**，每日加密備份至 **Google Drive**。
* [x] **帳務邊界與範圍定案**：
  * 資產存量（對帳單／市值）與日常收支（TWD 為主，支援支出／收入／轉帳）完全獨立計算（見 `docs/adr/0001-separate-assets-from-transactions.md`）。
  * 總覽僅計算**總資產**（不計入樂天信用貸款）；國泰世華銀行採網頁／App 手動補登；鉅亨買基金於系統設定頁提供「基準日期與基準單位數」設定。
  * 推播解析與去重（3 分鐘時間窗 + 同金額標記疑似重複、關鍵字自動分類）統一於後端處理，未確定項目進「待審核列表」。

---

## Agent skills

### Issue tracker

Issues and specs are tracked as local markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context repo (`GLOSSARY.md` and `docs/adr/` at repo root). See `docs/agents/domain.md`.
