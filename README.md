# 门店学堂

面向门店团队学习的 PWA（渐进式网页应用）。五个版块：**好案例 / 强人设 / 拍摄教程 / 剪辑教程 / 直播陪跑**，每个版块都可上传图文和视频，手机端体验友好，可安装到桌面、离线打开。

## 特性

- 📱 **移动优先**：底部导航、大按钮、适配刘海屏，手机上使用顺手
- 🖼️ **图文上传**：每个版块支持多图（最多 9 张）+ 文字说明
- 🎬 **视频上传**：支持 MP4 / MOV / WEBM，本地播放
- 💾 **本地存储**：内容保存在浏览器 IndexedDB，不上传服务器，隐私安全
- 📴 **PWA 离线**：安装到主屏幕后可离线打开应用外壳查看界面
- 🔍 **搜索**：按标题和说明快速筛选当前版块内容

> 说明：数据保存在**本机浏览器**。不同手机之间不会互相同步；清除浏览器数据会删除内容。重要资料请另行备份。

## 本地预览

PWA 需要通过 http 访问（不能用 `file://` 直接打开）。在项目目录执行：

```bash
python -m http.server 8080
```

然后浏览器访问 <http://localhost:8080>。

## 部署到 GitHub Pages

1. 在 GitHub 新建一个仓库（例如 `store-academy`）。
2. 把本目录所有文件上传到仓库（包含隐藏文件 `.nojekyll`）。
3. 进入仓库 **Settings → Pages**。
   - Source 选择 `Deploy from a branch`
   - Branch 选择 `main`，目录选择 `/ (root)`，保存。
4. 等待几分钟，访问 `https://<你的用户名>.github.io/<仓库名>/` 即可。
5. 首次打开需联网加载一次，之后可离线使用；点击页面右上角「安装」或浏览器菜单「添加到主屏幕」即可安装到手机。

注意事项：
- 若部署在子路径（如 `.../store-academy/`），本项目已使用相对路径，可正常工作，无需改动。
- HTTPS 是 PWA 安装的前提，GitHub Pages 默认提供 HTTPS。
- 修改 `sw.js` 顶部的 `CACHE` 版本号（如 `v1` → `v2`）可强制用户更新缓存。

## 目录结构

```
.
├── index.html              主页面
├── manifest.webmanifest    PWA 配置（名称、图标、主题色）
├── sw.js                   Service Worker（离线缓存）
├── .nojekyll               GitHub Pages 配置
├── css/style.css           样式（响应式）
├── js/db.js                IndexedDB 存储层
├── js/app.js               交互逻辑
├── icons/                  应用图标
└── make_icons.py           图标生成脚本（可删除）
```
