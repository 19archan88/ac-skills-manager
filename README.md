# 技能小管家 · ac-skills-manager

把散落在不同目录里的 Agent 技能放到一张管理页上。查找某个技能的安装位置，查看哪些技能用途相近，或在安装一组新技能前检查依赖和冲突。

[下载 v1.19.1 安装包](https://github.com/19archan88/ac-skills-manager/releases/download/v1.19.1/ac-skills-manager-v1.19.1.zip) · [版本记录](CHANGELOG.md) · [隐私与安全](SECURITY.md) · [MIT](LICENSE)

![独立启动后，技能小管家与两个演示技能的管理页](docs/dashboard.png)

*截图来自全新测试目录。独立启动时只能核实磁盘上的文件，进入智能体会话后才能核对可见性。*

## 在 Codex 中安装

下载上面的安装包，解压后把整个 `ac-skills-manager` 文件夹放到 Codex 技能目录。默认位置为 `~/.codex/skills/ac-skills-manager/SKILL.md`。如使用自定义 CODEX_HOME，请改用对应的 skills 目录。安装前检查同名目录，保留已有修改。也可在 Windows PowerShell 中用 Git 安装固定版本。

```powershell
$codexRoot = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $HOME '.codex' }
git clone --branch v1.19.1 --depth 1 https://github.com/19archan88/ac-skills-manager.git (Join-Path $codexRoot 'skills/ac-skills-manager')
```

重新打开 Codex 会话，输入

> 请使用 $ac-skills-manager 盘点当前项目与全局技能，展示完整管理页。先只读检查，列出需要我确认的项目。

第一次使用时确认自建技能和候选技能的识别方式。分类、关系和使用记录随已核实的证据逐步完善。若看不到管理页，可要求生成离线 HTML。

## 从电脑直接打开

本机运行需要 Node.js，已在 Windows 和 Node.js 24 验证，无需 npm install。双击 **启动技能小管家.cmd**，或在技能根目录执行下列任一命令。

```sh
node scripts/start.mjs
node scripts/start.mjs --project "项目目录"
node scripts/start.mjs --snapshot
```

- 默认扫描小管家自身、Codex 用户技能及系统目录和用户的 .agents/skills。指定项目时再检查项目内的 .agents/skills 与 .codex/skills。独立入口不读取会话和插件缓存。
- Windows 本机页支持重新检测和打开技能目录。保持启动窗口运行，结束时按 Ctrl+C，闲置 30 分钟后服务自动退出。快照模式打印 HTML 保存位置。非 Windows 环境默认生成快照，未做跨平台实机验证。
- 独立入口首次运行自动建立本机档案，后续启动补录可读的新入口。重检时发现的新增项可在下次启动时纳入。用户规则、插件归属和实际可见性需由智能体核实。独立入口与已存在的项目档案分开保存。
- 对话内嵌、文件下载及实际管理权限取决于宿主。离线文件无法直接操作系统。单页最多 300 项技能。

## 可以试试

| 想知道什么 | 操作 |
| --- | --- |
| 哪些技能值得保留？ | 从状态评估进入复核，比较用途、位置和上下游任务。 |
| 有哪些功能重叠？ | 多选技能进行对比，查看关系图谱。自动检查只覆盖同名、相同说明和已有关系。 |
| 新手从哪里开始？ | 浏览元技能、官方、精选和进阶四榜。选择单项、多项或整榜生成安装请求，先检查环境和权限。 |
| 如何分享？ | 导出 HTML、Markdown、PNG 或 PDF，分享前检查内容。 |

检测不会执行被检查技能的命令。推荐来自第三方，安装请求不会自动执行。字符统计不能直接换算为智能体真实启动占用。

## 更新与卸载

更新前备份技能目录和管理档案。另行解压新版，比对本地改动后替换技能目录并重开会话。卸载时先结束本机服务，把技能目录移出发现范围。档案与报告单独保存，按需备份或删除，详见 [数据位置](SECURITY.md)。

## 许可与致谢

本项目采用 [MIT](LICENSE)。随包分发的 [Lucide](assets/web/LUCIDE-LICENSE.txt) 与 [html2canvas](assets/web/vendor/html2canvas-LICENSE.txt) 保留各自许可。榜单所列第三方技能适用各自许可。

作者 · 阿昌 / [19archan88](https://github.com/19archan88)
