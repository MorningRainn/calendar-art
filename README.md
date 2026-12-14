# 雨庭 · Rain Garden

一款离线使用的 Windows 桌面番茄钟。把任务排进日历，选一项开始专注，再调一组适合自己的环境声。无需注册。

![雨庭桌面版中的今日清单和番茄钟](docs/today.png)

## 规划与专注

- 在「今日计划」输入任务并按回车。点击任务标题即可设置日期、时间、优先级、预计番茄数和备注。计划时间用于排序。
- 在「日历」选中日期查看当天清单。把任务拖到其他日期即可改期。「全部任务」支持搜索、筛选和处理过期任务。
- 点任务旁的播放按钮开始专注。默认专注 25 分钟，短休息 5 分钟，每完成四轮进入 15 分钟长休息。每轮单独启动，暂停、重置或跳过都不会增加完成次数。
- 「专注统计」按结束时的本地日期统计，显示近七天的分钟数、任务与完成时间。运行中的计时按结束时间恢复，关闭程序期间不会发出提醒，重新打开会结算到期的一轮。
- 「环境声」提供四种预设和六路可叠加的本地合成音。可收藏自己的配比，定时关闭前最后十秒会淡出。

[月历截图](docs/calendar.png) · [混音台截图](docs/sounds.png)

## 从源码运行

开发环境使用 Windows x64 和 Node.js 24。初次安装需要联网下载依赖与 Electron 运行时。

```powershell
npm ci
npm start
```

```powershell
npm test
npm run test:desktop
npm run pack
```

桌面测试会在临时用户目录中运行，截图写入 `test-results`。打包命令生成 `dist/RainGarden/RainGarden.exe`，分发或移动时请保留整个 `RainGarden` 文件夹。重复构建前请先移走旧的输出文件夹。

## 本地数据

Windows 版在 `%APPDATA%\Rain Garden\garden.json` 保存任务、计时状态、专注统计和混音设置，每次写入前将上一份文件保留为 `garden.json.bak`。数据是未加密的本地 JSON。可在「设置」导出和恢复备份。恢复会替换当前数据，请先导出需要保留的版本。

## 许可

代码与原创插画采用 [MIT 许可](LICENSE)。图标来自 [Lucide](https://github.com/lucide-icons/lucide)，Windows 版保留了 Lucide 和 Electron 的许可文件。环境声混音的设计参考了[泡泡白噪音](https://www.ppbzy.com/)，所有声音均由程序在本地生成。

## 仓库历史与日历画

本仓库最初用于绘制下面的日历画。以 `Generated calendar art` 开头的 373 条提交全部用于绘画。桌面应用首次提交于 2026 年 12 月 14 日。

![从初夏的几片新叶，到次年春夏盛开，再到深秋后的回绿](garden.svg)

这是一幅程序生成的日历画，画面从 2025 年 6 月 1 日延伸到 2026 年 12 月 14 日。每列是一周，最上方是星期日。每次绘画提交为一格添一片花瓣，每六片围成一层。春夏的两朵重瓣花里藏着金色花心。

整幅作品于 2026 年 12 月 14 日批量生成。Git 作者日期用来定位画面中的格子，提交者时间记录实际生成时间。这些日期和提交数量仅用于绘画，不能代表当时的软件开发工作量。

This calendar artwork was generated in a single session on December 14, 2026.
Each art revision adds one petal to the SVG. Author dates are canvas coordinates.
Committer timestamps record generation time. The history is synthetic.
