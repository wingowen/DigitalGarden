# Digital Garden · 数字花园

公开的数字花园站点，基于 [Quartz v4](https://quartz.jzhao.xyz/)。由私有仓库 `about-wingo` 按白名单同步可公开内容，本仓库只存放公开部分。

## 站点模块

- **学习记录**：技术笔记，按主题分目录
- **图片墙**：旅行照片，按国家 → 省份 → 地点聚合，顶部随机精选图
- **To Do / 复习**：阅读与复习计划

## 本地开发

需要 Node.js 22（见 `.node-version`）：

```bash
npm install
npx quartz build       # 输出到 public/
npx quartz serve       # 本地预览
```

## 部署

Netlify 连接本仓库后自动构建：

| 配置项 | 值 |
|---|---|
| Build command | `npx quartz build && cp -r public/static/admin public/admin` |
| Publish directory | `public` |
| Node version | 22 |

命令里多出的 `cp` 是把 Decap CMS 后台从 Quartz 的 `static/` 输出挪到惯例路径 `/admin/`。

## 后台管理（精选照片勾选）

站点根目录 `/admin/` 是 Decap CMS 后台，可在网页上勾选照片墙的精选图，无需手改 JSON：

| 文件 | 作用 |
|---|---|
| `quartz/static/admin/config.yml` | git-gateway 后端 + `photo-picker` 自定义字段，指向 `content/site-settings.json` |
| `quartz/static/admin/index.html` | CMS 入口，引入 Decap CMS 与 Netlify Identity |
| `quartz/static/admin/photo-picker.js` | 自定义 widget：读 `/photos.json` 渲染缩略图网格，勾选写回精选名单 |

**Netlify 一次性配置**：Identity → Enable Identity；Git Gateway → Enable Git Gateway；Invite users 邀请自己。之后访问 `https://<站点>/admin/` 登录后即可勾选。

勾选后点 Publish，CMS 自动 commit 到本仓库 → Netlify 重建 → 站点生效。

## 同步

内容由私有仓库的同步程序按白名单推送，本仓库不直接编辑 `content/学习记录/` 下的笔记（会被下次同步覆盖）。可自由修改的站点级文件：`site-settings.json`、站点配置、CMS 后台。

## 照片查重

新增照片后先体检一遍，避免连拍/重复上墙：

```bash
uv run --with pillow --with numpy python3 scripts/find-duplicates.py
```

读 `content/photos.json`，用 pHash 比对 `content/photos/thumb/` 全部缩略图，列出构图接近的候选对（含日期、地点、清晰度），并在根目录生成 `dup-report.html`，左右并排看图拍板。脚本只读不删。

确认重复后的处理：`photos.json` 删掉一条 → 移除 `thumb/` 与 `large/` 下同名两个文件 → 构建验证。同一瞬间优先保留清晰度（Laplacian 方差）更高的那张。
