# 恢复《熄炎》的一条照片分析

## 从电脑处理队列

先安装官方 Claude Code 命令行、在电脑上登录自己的账户，并用 Git 克隆一个专用副本，指向**私有同步仓库**。还需要 Node.js 22 和能推送该仓库的 Git 登录。[Claude Code 安装说明](https://code.claude.com/docs/en/setup)

Windows 上请用官方安装脚本安装 Claude Code（装好是 `claude.exe`）。用 npm 装的是 `claude.cmd`，Node 不能直接启动它，worker 会提示找不到 Claude Code。

这个工具只处理皮肤照片任务。护肤记录、饮食、补剂、周报这些问题它会跳过，需要另外回答。

在工具目录中运行：

```powershell
node worker.mjs "你的私有同步仓库目录"
node worker.mjs "你的私有同步仓库目录" --publish
node worker.mjs "你的私有同步仓库目录" --publish --watch
```

第一条只查看排队数量。第二条处理一条皮肤照片任务，只把有效结果写回原文件。先确认手机能同步显示结果，再考虑第三条。第三条在电脑保持运行时每分钟检查一次，按顺序处理皮肤照片任务；按 Ctrl+C 停止，遇到模型或推送错误则停下来。每次分析会把该任务引用的照片和相关记录发送给 Anthropic Claude。确认愿意发送后再使用 `--publish`。

## 手动恢复一条任务

《熄炎》手机端把 `waiting` 任务写入私人同步仓库的 `kyrj/ai/`。让 Claude Code 处理一条任务，再把结果写回同一个文件，手机下次同步时就能取回。本工具负责验证并生成手机接受的结果文件。它使用 Node.js 22，在本机运行。

1. 从私人同步仓库的默认分支选取一条 `kind` 为 `skin` 且 `status` 为 `waiting` 的任务，复制成 `original-job.json`。在一个独立的本地文件夹里，只放这份任务和它的 `photos` 列表指向的照片，保留列表中的相对路径。
2. 在 Claude 桌面端选 **Code → Local**，打开这个独立文件夹。确认愿意把该任务引用的照片和相关记录提供给 Claude 后，粘贴下面的指令。[Claude Code 桌面端使用说明](https://code.claude.com/docs/en/desktop#start-a-session)

```text
请处理当前文件夹里的 original-job.json。这是《熄炎》的一条照片分析任务。
只读取 original-job.json 和它的 photos 列表明确列出的照片，按列表顺序分析。
只把任务 prompt 要求的答案 JSON 对象写入 Claude-answer.json。回答至少包含非空的 summary，
按 prompt 的字段返回可观察到的信息。不确定的细节写为未知，避免给出医学诊断。
请保留 original-job.json 和照片原样。不要访问其他文件夹或 GitHub，也不要提交任何文件。
```

3. 在 PowerShell 中运行下面的命令。示例假设你当前所在的文件夹能看到 `complete.mjs` 和两份输入文件。文件放在不同目录时，把参数换成完整路径。

```powershell
node complete.mjs original-job.json Claude-answer.json new-job.json
```

4. 打开 `new-job.json`，确认 `id` 与原任务一致、`status` 是 `done`、`answer` 是 JSON 对象。在私人同步仓库的默认分支上，把原来那一个 `kyrj/ai/<id>.json` 的内容更新为结果文件。只更新这一份原任务，保留其他记录。回到创建任务的手机主屏幕版《熄炎》，点 **Settings → Sync your phone and computer → Sync now**，然后到 **Skin → Photos** 看结果。

这套流程是单次恢复。先验证一条，再决定是否为后续任务接入自动处理。

在工具文件夹运行 `node demo.mjs` 可以用虚构任务验证回写格式和防覆盖行为。
