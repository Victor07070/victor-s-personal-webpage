# 素水 Still Waters — Victor Ye 个人网站

纯静态站点（HTML + CSS + 原生 JS），无构建步骤，无需安装任何依赖。

## 目录结构

```
index.html                 首页（也是整站入口，含 HOME / ABOUT / PROJECTS / TRACE 四部分）
assets/home.css            首页排版、导航、响应式布局和交互区域
assets/home.js             垂钓者、鱼线、水波、跃鱼、海鸥和触控
assets/trace.css           Trace 涟漪转场和湖面排版
assets/trace-*.svg         远山、垂柳、落叶、纸船与水纹
assets/dive.css            首页进入 Projects 的推进镜头、照片展开和水下布局
assets/water-light.svg     水下光影与水面波纹
assets/reeds.svg           左侧水草、卵石
assets/pebbles.svg         右侧水螺与河床
assets/                    纸纹、标题字、垂钓者原图、照片、杂志扫描图
fonts/                     自托管字体（霞鹜文楷子集、Caveat、Space Grotesk）
project-cards/             三张项目卡片（各自是完整页面，以 iframe 嵌入 PROJECTS）
  ├─ project-card-xi.html      01 项目实践「晞」
  ├─ project-card-intern.html  02 实习
  ├─ project-card-award.html   03 获奖
  ├─ card-details.css          三张卡片共用的排版规则
  ├─ back-*.webp               后排纸卡的轻量预览
  ├─ card-xi-assets/           01 卡素材（含 plan.pdf / manual.pdf / model.zip 可下载文件）
  ├─ card-intern-assets/
  └─ card-award-assets/
```

**注意**：`project-cards/` 整个目录必须与 `index.html` 平级，卡片内的相对路径才有效。

## 本地预览

解压后，使用 Chrome 打开 `index.html` 即可预览。如浏览器限制本地文件访问，可在项目目录启动本地服务。

```bash
cd 项目目录
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

## 部署到 GitHub Pages

1. 在 GitHub 新建仓库，把本目录内的**全部文件**提交推送（含 `project-cards/`）。
2. 仓库页面 → **Settings → Pages**。
3. Source 选 **Deploy from a branch**，Branch 选 `main`、目录选 `/ (root)`，保存。
4. 等 1–2 分钟，刷新页面，顶部会出现访问地址：`https://<用户名>.github.io/<仓库名>/`。

## 部署后自查

- 首页纸纹、标题、垂钓者是否显示（字体走自托管，不依赖外网）
- 点水下的小包 → 能否进入 PROJECTS，三张卡片是否正常
- 从首页点击 Projects 导航或小包，镜头会以小包当前的位置为中心推进。系统开启「减少动态效果」时跳过推进，游鱼和气泡保持静止。
- 卡片里的 PDF 是否**在新标签页**打开（浏览器自带阅读器可保存），Materials 里的建模 zip 能否下载
- 鼠标靠近海鸥会加快振翅。点击、轻触或用键盘选中后按回车，三只海鸥会依次飞起、滑回。
- 点导航 Trace 或首页的鱼漂，水纹放大后进入诗页。开启「减少动态效果」时跳过推进和振翅。

## 备注

- PDF 一律 `target="_blank"` 新标签页打开：卡片是以 iframe 嵌入的，PDF 若在 iframe 内加载会顶掉卡片内容、导致浮窗关不掉。
- `card-xi-assets/model.zip` 约 22 MB，仅在点击下载后传输。进入 Projects 时只加载当前卡片及轻量纸边，后续翻卡按需加载，已打开的卡片保留在当前页面中。
- 站内所有路径均为相对路径，换域名或子目录部署无需改代码。
