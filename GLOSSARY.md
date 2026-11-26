# 自動記帳與個人資產追蹤系統 — 領域詞彙表 (Glossary)

本文件定義系統內核心領域名詞，確保後端 API、Web 前端與 Android App 使用一致的業務語彙。

## Language

**Total Assets (總資產)**:
個人持有之 **Fund** 市值、**Taiwan Stock** 總市值與 **Bank Deposit** 總額的加總（本系統不計入信用貸款負債）。
_Avoid_: 淨資產 (Net Worth)、總餘額

**Asset Snapshot (資產快照)**:
系統於特定時間點記錄的 **Total Assets** 與各資產類別明細數值，用於繪製歷史資產趨勢。
_Avoid_: 歷史紀錄、備份

**Bank Deposit (銀行存款)**:
各銀行最新一期電子綜合對帳單所載之臺幣與外幣折合臺幣結算餘額（或手動補登餘額），不隨日常 **Transaction** 即時增減。
_Avoid_: 帳戶餘額、活存

**Fund (基金)**:
透過鉅亨買基金持有之投資部位，以基準單位數累計後續申購／贖回單位數，並乘以當日最新淨值計算市值。
_Avoid_: 投資組合、共同基金

**Taiwan Stock (台股庫存)**:
透過永豐金證券投資日報擷取之台股庫存總市值與未實現損益。
_Avoid_: 股票、證券

**Transaction (收支紀錄)**:
單筆日常支出、收入或內部轉帳紀錄（統一以 TWD 計價），來源為手動輸入或 **Payment Notification**；其中內部轉帳不計入月度收支統計，且所有紀錄皆不反向扣減 **Bank Deposit**。
_Avoid_: 帳目、流水、扣款

**Payment Notification (消費推播)**:
由 Android 裝置攔截並上傳至後端的行動支付或銀行刷卡／轉帳通知原始事件，經解析與去重後產生 **Transaction**。
_Avoid_: 簡訊、通知訊息
