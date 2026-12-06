# 吳祥麒 Xiang-Qi Wu — 可公開分享的個人數位名片 Web

整合 **INNORA AI 命盤（造物靈匠 · 處女座）** 與個人實作履歷、專業證照打造的響應式個人名片網站，純靜態網頁架構（零建置工具依賴），可直接上傳至 **GitHub Pages**、**cPanel** 或 **Vercel / Netlify** 公開分享。

## 特色功能
- **互動式 AI 命盤六維雷達圖**：對應「行動執行 78 / 探索動機 68 / 協作溝通 66 / 學習敏捷 62 / 商業嗅覺 52 / 技術底子 50」，點擊任一維度即時查看專案佐證，亦可查看原始圖卡。
- **可公開分享與隱私分級切換**：
  - 預設 **公開模式**（僅顯示 `xc916019@gmail.com`、GitHub 與作品展示，隱藏手機號碼與學號信箱，適合放到社群自介或公開連結）。
  - 傳給人資或面試官時，可加上 `?mode=full` 參數或切換右上角「完整模式」，立即顯示手機與校園信箱。
- **內建離線 QR Code 產生器**：開啟「分享名片」即可掃碼開啟名片或下載 QR Code 圖檔（無需外部 CDN）。
- **一鍵加入通訊錄 (`.vcf`)**：手機開啟名片可直接下載 vCard 聯絡人檔。
- **雙語切換（繁中 / EN）＋ 深淺主題切換 ＋ 列印 / 存成 PDF 排版**。

## 檔案結構
- `index.html` — 主頁面結構與社群分享 Open Graph Meta 標籤
- `styles.css` — 雙主題樣式（Midnight Artisan Gold / Light Paper）與列印樣式
- `data.js` — 個人資料、AI 命盤數據、專案、證照與中英文內容（日後可直接在此修改）
- `qr.js` — 零依賴標準 QR Code 編碼繪製模組
- `app.js` — 雷達圖繪製、篩選、vCard 匯出、分享彈窗與互動邏輯
- `assets/avatar.jpg` — 個人頭像
- `assets/ai-natal-chart.jpg` — INNORA AI 命盤原圖

## 如何公開部署分享
1. **cPanel（你已有 `lohas.vaserver.com` 主機）**：將整個 `personal-card` 資料夾上傳到 `public_html/card/`，即可透過 `https://你的網域/card/` 分享。
2. **GitHub Pages（免費）**：於 GitHub (`BTT45452`) 建立 repo（例如 `card` 或 `BTT45452.github.io`），上傳本資料夾所有檔案並於 `Settings → Pages` 啟用 `main` branch 即可。
3. **本機預覽**：在資料夾開啟終端機執行 `python -m http.server 8080`，瀏覽 `http://localhost:8080`。
