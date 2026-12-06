<p align="center"><img src="icon-512.png" width="160" alt="熄炎的图标：「炎」字上斜压一片叶子"></p>

<h1 align="center">熄炎</h1>

<p align="center">抗炎日记：记饮食、训练、护肤、睡眠和压力，攒够一周后打分，按文献证据排出下周最该改的几件事。</p>

<p align="center"><a href="https://shixuanzhang01.github.io/xiyan/">打开或安装：shixuanzhang01.github.io/xiyan</a></p>

## 怎么装

- 安卓：用 Chrome 打开上面的网址，在菜单里选「安装应用」。
- iPhone：用 Safari 打开，点分享，选「添加到主屏幕」。

装好后从桌面图标打开，不用登录，没网也能用。有网时会在后台下载新版，下次打开生效。

## 数据

记录和照片只存在自己的手机里，不会上传到这里。换手机或删掉桌面图标之前，先在「综合」页底部点「导出备份」。

想让手机和电脑同步：在「综合」页的「手机和电脑同步」里连上自己的 GitHub 私有仓库（仓库和 token 自己建，token 只存在各自的设备上）。连上以后记录和照片会存进那个仓库，两台设备自动合并改动。

建议只作参考，不能代替医生诊断。

## 文件

- `index.html`：整个 app
- `sw.js`：离线缓存
- `manifest.webmanifest`、`icon-*.png`：桌面上的名字和图标
- `logo.svg`：图标源文件（用 Noto Serif SC 900 渲染）

## Claude Code 照片任务

电脑端处理与自动检查步骤见 [队列处理说明](tools/claude-queue/README.md)。工具只处理私有同步仓库中待处理的皮肤照片任务。
