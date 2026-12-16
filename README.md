# 素水 Still Waters — Victor Ye 个人网站
访问链接：
**https://victor-s-personal-webpage.pages.dev/**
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
