# Projects 卡片组件包（3 张，可直接移植）

每张卡片都有独立的 HTML、手绘纸质底板和素材查看器。卡片可用宽度在 880px 以内时，双栏切换为单栏。

## 文件

| 文件 | 卡片 | 内容 |
|---|---|---|
| project-card-xi.html | 01 | 「晞」主题公益艺术展 |
| project-card-intern.html | 02 | 毕马威华振会计师事务所 · 审计实习 |
| project-card-award.html | 03 | 元气森林高校创新挑战赛 · 调弦茶 Tune·Tea |

三张卡片共用 `card-details.css` 和 `paper-clip.webp`。移植时保留目录内的相对路径。

## 引用和加载

- 从上级目录单独嵌入卡片时，可用 `<iframe src="project-cards/project-card-award.html" title="调弦茶"></iframe>`。
- 上级 `index.html` 中的 `loadCard` 按需加载卡片。背后的卡片先用 `back-*.webp` 显示纸边。翻过的卡片会保留在页面中，便于再次查看。
- 01 使用 `card-board-v5.webp`，窄屏改用 `card-board-top.webp`、`card-board-mid.webp` 和 `card-board-bottom.webp`。角落插画为 `card-xi-scene.webp`，附件在 `card-xi-assets/`。
- 02 使用 `card-board-blue-*.webp` 和 `card-intern-assets/`。点开实习证明才加载原图。
- 03 使用 `card-board-doodle-*.webp` 和 `card-award-assets/`。方案封面为 `deck-thumb.webp`，查看时按页读取 `deck-p1.webp` 至 `deck-p6.webp`。

## 常用定制点

- 在各自的 HTML 中修改项目文字、序号和素材链接。在 `card-details.css` 中统一调整字号、留白和窄屏排版。
- 01 的照片和建模文件支持下载，手册在新标签页打开。02 和 03 的素材在卡内预览。
- 01 相册里的「查看原图」在卡片内打开。点击左右箭头切换照片，点关闭、虚化区域或按 Esc 返回相册。
- 01 的相册使用 `photo-XX-thumb.webp` 缩略图。网站部署后直接下载原始 JPG。本地双击打开时，浏览器可能忽略本地文件链接的下载属性，首次打开相册时才读取 `photo-offline.js` 中的原图副本。替换照片后请同步更新缩略图和本地副本。
