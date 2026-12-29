https://github.com/user-attachments/assets/db904bfb-9a6a-4301-a7ea-cb0d321adf21

# ✂️ 村瀨紙芸 (Murase Shigei)

> **村瀨亮介のペーパークラフト / Interactive Papercraft Pattern & 3D Assembly Guide**  
> A4用紙1枚（1/3.6スケール）で作れる展開図PDFと、ブラウザ上で動く3D組み立てガイド。

[![Deploy GitHub Pages](https://github.com/MuraseRyosuke/murase-shigei/actions/workflows/pages/pages-build-deployment/badge.svg)](https://github.com/MuraseRyosuke/murase-shigei/actions/workflows/pages/pages-build-deployment)
![Version](https://img.shields.io/badge/Version-V1.0-blueviolet?style=flat-square)
![Scale](https://img.shields.io/badge/Scale-1%2F3.6_(A4)-orange?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

+ **[▶︎ 公開サイト・3D組み立てガイドを開く (Live Site)](https://shigei.muraseryosuke.info/)**

---

## 📖 概要

**村瀨紙芸**は、村瀨亮介の胸像をA4用紙1枚・全8パーツ（1/3.6スケール）に落とし込んだペーパークラフトプロジェクトです。

印刷面に折り線を入れないクリーン版と補助線入りのガイド版、2種類の展開図PDFを配布しています。さらに、スクロールに連動して展開図の切り出しから各パーツの折り方・接着・完成までを3Dで確認できるインタラクティブな組み立てガイドを GitHub Pages で公開しています。

---

## ✨ 主な機能 (Features)

* **インタラクティブ 3D 組み立てガイド**: 外部サーバー不要の軽量 WebGL ビューワー（`js/viewer3d.js`）。スクロールやシークバー、ステップ操作ボタンに合わせて、A4台紙からの切り出し・山折り／谷折り・接着順をアニメーションで確認できます。
* **表示切り替え・再生コントロール**: 「質感／パーツ」色分け表示、折り線・接着辺の表示切替、折り方の個別リプレイ、視点リセット、自動再生に対応しています。
* **2D 図解＆展開図サムネイル**: 各工程で切り出すパーツの位置と、クリックで拡大できる折り線図を確認できます。
* **わかりやすい手順ナビゲーション**: 分数形式の工程表示、点線メモ用紙風の解説カード、重要語句の色分け、前・次ボタンの「もどる！／オッケー！」ツールチップなど、作業中に見やすい UI に整えています。
* **コンビニプリント対応**: 公開サイトから PDF ダウンロードに加え、セブン-イレブン／ファミリーマート／ローソン等のマルチコピー機向け印刷案内（予約番号・QRコード）も確認できます。
* **レスポンシブ対応**: デスクトップから iPhone 13 mini などの小型スマートフォンまで快適に閲覧できます。

---

## 📥 展開図・印刷方法 (Download & Print)

公開サイトのダウンロードセクション、または本リポジトリ内の `assets/` から取得できます。

| ファイル | 仕様 | 用途・特徴 |
| :--- | :--- | :--- |
| [`assets/murase_ryosuke_papercraft.pdf`](./assets/murase_ryosuke_papercraft.pdf) | A4 1枚 / V1.0（折り線なし） | 仕上がり重視のクリーン版。外側の目盛り同士を結んで折り筋をつけてから切り抜きます。 |
| [`assets/murase_ryosuke_papercraft_guide.pdf`](./assets/murase_ryosuke_papercraft_guide.pdf) | A4 1枚 / V1.0（折り線ガイド付き） | 山折り（破線）・谷折り（一点鎖線）を色分けした補助線入り版。 |

* **推奨用紙**: 少し厚めのマット紙やケント紙（`0.15〜0.20mm` 程度）。お好みの用紙サイズに拡大・縮小して印刷することも可能です。
* **コンビニ印刷**: 最新の予約番号・ユーザー番号および QR コードは [公開サイトのダウンロード欄](https://shigei.muraseryosuke.info/#download) をご確認ください。

---

## 💻 使用技術 (Technologies)

* **Frontend**: HTML5, CSS3, Vanilla JavaScript
* **3D Rendering**: WebGL (`js/viewer3d.js` — 独自実装の軽量ビューワー)
* **Animation**: GSAP (`ScrollTrigger`)
* **Typography**: Noto Sans JP (Google Fonts)
* **Hosting**: GitHub Pages (Custom Domain: `shigei.muraseryosuke.info`)

---

## 📂 ディレクトリ構成 (Repository Structure)

```text
.
├── assets/
│   ├── murase_ryosuke_papercraft.pdf       # 展開図PDF（折り線なし・V1.0）
│   ├── murase_ryosuke_papercraft_guide.pdf # 展開図PDF（折り線ガイド付き・V1.0）
│   ├── bust_mini.png                       # OGP・補助表示用ミニ3D画像
│   ├── netprint_qr.png                     # コンビニ印刷用QRコード
│   ├── comic_p2.jpg 〜 comic_p6.jpg        # 用意するものモーダル用イラスト
│   ├── favicon.png                         # ファビコン（PNG）
│   └── apple-touch-icon.png                # Apple Touch Icon
├── data/
│   └── model_data.js                       # 3Dメッシュ・展開図・手順データ
├── js/
│   ├── vendor/                             # GSAP / ScrollTrigger
│   ├── app.js                              # スクロール連動・UI制御
│   └── viewer3d.js                         # WebGL 3Dビューワー本体
├── styles/
│   └── style.css                           # スタイルシート
├── index.html                              # 公開サイト本体
├── favicon.ico                             # ファビコン（ICO）
├── CNAME                                   # カスタムドメイン設定
├── .nojekyll                               # Jekyll無効化設定
├── .gitignore                              # 除外設定
├── LICENSE                                 # ライセンスファイル（MIT）
└── README.md                               # 本ドキュメント
```

---

## 📝 変更履歴 (Changelog)

* **V1.0** — 展開図PDF 2種（折り線なし／折り線ガイド付き）、インタラクティブ 3D 組み立てガイド、コンビニ印刷案内、カスタムドメイン（`shigei.muraseryosuke.info`）を公開。小型スマートフォン（iPhone 13 mini 等）の表示・シークバー挙動、OGP メタデータ、リポジトリ構成を整備。

---

## 📜 ライセンス (License)

Copyright © 2026 Ryosuke MURASE.  
このプロジェクトは [MIT License](./LICENSE) の下で公開されています。

---

**Author:** Ryosuke Murase
