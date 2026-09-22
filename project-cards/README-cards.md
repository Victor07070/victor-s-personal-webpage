# Projects 卡片组件包（3 张，可直接移植）

三张独立的「项目卡片」HTML 组件，各带手绘纸质底板（透明背景、可浮在任意页面底色上）、
水墨墨珠交互（可拖拽/弹射）、素材浮窗查看器。响应式：桌面双栏、窄屏（≤880px）自动单栏。

## 文件

| 文件 | 卡片 | 内容 |
|---|---|---|
| project-card-xi.html | 01 | 「晞」主题公益艺术展 |
| project-card-intern.html | 02 | 毕马威华振会计师事务所 · 审计实习 |
| project-card-award.html | 03 | 元气森林高校创新挑战赛 · 调弦茶 Tune·Tea |

其余文件为三张卡片引用的底板切片、素材图与共用脚本（ink-drop.js、paper-clip.png），
**与 HTML 必须保持在同一目录**（本包内路径已平铺，解压即用，勿改动相对路径）。

## 移植方法

1. 把整个解压目录放进你的项目（或只取你需要的卡片 + 它引用的文件，见下）。
2. 整页引用：直接 iframe `<iframe src="project-card-award.html">`；
   或组件式移植：把该 HTML 的 `<style>`、`<article class="card">`、`<script src="ink-drop.js">`
   三段拷进你的页面，并保证底板/素材路径可达。
3. 各卡片引用清单（其它文件可按需删减）：
   - 01 xi：card-board-top/mid/bottom.png、card-board-v5.png、card-xi-scene.png、
     card-xi-assets/（cover、qrcode、photo-01~06）、paper-clip.png、ink-drop.js
   - 02 intern：card-board-blue-top/mid/bottom.webp、
     card-intern-assets/（internship-cert.png、internship-cert-thumb.jpg、kpmg-office.webp）、
     paper-clip.png、ink-drop.js
   - 03 award：card-board-doodle-top/mid/bottom.webp、
     card-award-assets/（tune-tea-poster、product-01~03、deck-p1~p6）、
     paper-clip.png、ink-drop.js

## 常用定制点

- 卡片序号芯片：`<span class="chip-no">01</span>`（只写当前序号，不含总数，便于追加卡片）
- 页面底色：`:root` 的 `--paper`（当前 #FFFFFF，卡片为透明浮出效果）
- 素材查看器为**只看不下载**（无 download 入口）
