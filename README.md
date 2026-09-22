# 素水 Still Waters — Victor Ye 个人网站

纯静态站点（HTML + CSS + 原生 JS），无构建步骤，无需安装任何依赖。

## 目录结构

```
index.html                 首页（也是整站入口，含 HOME / ABOUT / PROJECTS / TRACE 四部分）
assets/                    首页素材：纸纹、标题字、垂钓者、照片、杂志扫描图
fonts/                     自托管字体（霞鹜文楷子集、Caveat、Space Grotesk）
project-cards/             三张项目卡片（各自是完整页面，以 iframe 嵌入 PROJECTS）
  ├─ project-card-xi.html      01 项目实践「晞」
  ├─ project-card-intern.html  02 实习
  ├─ project-card-award.html   03 获奖
  ├─ card-xi-assets/           01 卡素材（含 plan.pdf / manual.pdf / model.zip 可下载文件）
  ├─ card-intern-assets/
  └─ card-award-assets/
```

**注意**：`project-cards/` 整个目录必须与 `index.html` 平级，卡片内的相对路径才有效。

## 本地预览

不能直接双击打开（iframe 与本地文件协议会有跨域限制），需要起一个本地服务：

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
- 卡片里的 PDF 是否**在新标签页**打开（浏览器自带阅读器可保存），Materials 里的建模 zip 能否下载
- 点导航 TRACE → 杂志剪报是否显示

## 备注

- PDF 一律 `target="_blank"` 新标签页打开：卡片是以 iframe 嵌入的，PDF 若在 iframe 内加载会顶掉卡片内容、导致浮窗关不掉。
- `card-xi-assets/model.zip` 约 22 MB（内含 `展会建模.skp`，原 29 MB）。它是全站体积大头；若嫌加载慢可换轻量化格式（如 `.glb`）。
- 站内所有路径均为相对路径，换域名或子目录部署无需改代码。
