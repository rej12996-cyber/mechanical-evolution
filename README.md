# 机械进化论

离线中文机械创造与进化模拟游戏 · 1.0.0 · Windows x64

玩家设计一副能动的身体，再看它在重力与摩擦下寻找步态。活塞的节律和触地反应、轮速以及可选的结构变化都由真实试跑的结果决定。应用无需登录，所有计算、存档和画面均在本机完成。

## 开始游玩

发行包完整解压后运行 `机械进化论/机械进化论.exe`。请保留相邻文件和子目录。新手可以从工坊的十步装配课开始，喜欢实验的玩家可以按 [进化实验手册](docs/进化算法.md) 复现一组跨地形比较。

- [快速上手](快速上手.txt)
- [离线图文玩家指南](docs/玩家指南.html)
- [物理模型与误差测量](docs/物理模型.md)
- [真实训练的三张可导入作品卡](docs/对照实验/复现方法.txt)
- [发行验证记录](docs/发行验证.md)

## 从源码构建

测试所用环境为 Windows 11 x64、Node.js 24.21.0 和 npm 11.19.0。在源码根目录打开 PowerShell。首次构建需要下载锁定版本的开发依赖和 Electron 运行时。命令使用 npm.cmd，以兼容禁止运行 PowerShell 脚本的系统。

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run package
```

打包完成后运行 `release\机械进化论\机械进化论.exe`。构建脚本会编译渲染器和两个独立计算线程，打包为 ASAR，复制 Windows x64 运行时、图标、简繁中文与英文语言资源、许可和文档。正式包不需要 npm 或互联网。首次获取 Electron 失败时可在当前终端指定可用镜像，再执行命令。

```powershell
$env:ELECTRON_MIRROR='https://npmmirror.com/mirrors/electron/'
node node_modules/electron/install.js
npm.cmd run package
```

### 开发和测试

| 命令 | 用途 |
| --- | --- |
| `npm.cmd run dev` | 在本机 127.0.0.1 提供开发版，浏览器存档与桌面版分离 |
| `npm.cmd start` | 构建后直接启动 Electron 桌面版，与正式软件共用默认存档 |
| `npm.cmd run check` | 严格 TypeScript 校验 |
| `npm.cmd test` | 核心仿真、进化、分享、输入校验与挑战规则 |
| `npm.cmd run test:ui` | 两套界面端到端测试，使用本机 Chrome 和独立临时存档 |
| `npm.cmd run test:desktop` | 在打包后运行真实 EXE，验证断网、实际存档、分支、比赛、帧率、装配课和跨档交换 |
| `npm.cmd run examples` | 从原型重新训练并生成三张样机海报，需要 Chrome |
| `node scripts/icon.mjs` | 重新绘制多分辨率程序图标，需要 Edge 或 Chrome |

界面与桌面测试会生成 `qa/` 下的本地截图和日志。桌面测试会打开游戏窗口并自动操作与退出，使用独立数据目录。测试中保持窗口可见，以免系统降低前台渲染频率。其他压力和泛化测试命令见两份技术文档。发布包已包含游戏使用的全部素材，不要求本地安装美术或音频工具。

## 设计与实现

| 源文件 | 职责 |
| --- | --- |
| `src/core.ts`、`src/model.ts` | 机体、赛道、训练数据、约束校验与关卡 |
| `src/sim/physics.ts`、`tracks.ts` | 定步长二维约束求解、轮轴、接触、地形与实际计分 |
| `src/sim/evolution.ts`、`worker.ts` | 种群选择、节律控制、形态变异、谱系和随机状态恢复 |
| `src/sim/validationWorker.ts`、`src/validation.tsx` | 独立的未知赛道和配重实验 |
| `src/art/`、`src/view.tsx` | 机械绘制、分层景深、镜头、分道显示与回放 |
| `src/workshop.tsx`、`src/lesson.tsx` | 结构编辑、撤销重做、装配课与参数试跑 |
| `src/lab.tsx`、`src/reel.tsx`、`src/race.tsx` | 训练、进化纪实、竞技、纪录影像与奖励 |
| `src/store.ts`、`src/db.ts` | 页面状态、路线存档、恢复与分支来源 |
| `src/share.ts`、`src/dialogs.tsx` | 机库、作品 PNG 私有数据块、导入导出 |
| `app/`、`scripts/pack.mjs` | 桌面外壳、隔离预载脚本与便携式打包 |

每代保存完整种群和亲本索引，末代保留可续训的随机状态与探索档案。训练线程一次只接收一代任务。暂停会取消尚未完成的那一代，继续时以末代完整数据为准。实验配置在路线建立后固定，修改配置需创建分支或重新设置实验。回放通过对该个体重新积分实现，帧率与倍速影响显示节奏。单路线最多 500 代，允许从任意已记录个体再开分支。

## 素材与组件

机械、关卡、场景、粒子、应用图标由本项目代码绘制。配乐为使用 Sound 生成的原创器乐，游戏中使用 `public/horizon.mp3`。操作与触地音使用 Web Audio 实时合成。界面采用系统字体、Lucide 图标和 React。运行时采用 Electron 和 Chromium，相应许可随发行目录提供。此项目未使用赛事组织方标志、现成游戏角色或商业音乐录音。

## 范围

本作是本地单机游戏，使用文件分享作品，竞技场最多四台机械独立计时，不提供在线匹配或服务器排行榜。模拟以平面机构研究和玩法为目标。有关无质量连杆、轮轴反扭矩、积分误差及不同运行时复现的限制，请阅读两份技术文档。

