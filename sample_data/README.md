# sample_data — Midway CV replay 原始数据与测算（2026-12-27）

一局中途岛（Midway）合作模式 replay 的全部导出数据，供独立复算（Gemini 验算）。
Muse 已先测算一遍，结果在本文最后一节，原始数据足够推翻或确认每一项。

## 本局概况

- Replay：`20261227_114438_PASA110-Midway_58_RidgeNew.wowsreplay`（原文件，二进制）
- 2026-12-27 11:44:38 开局，地图 58_RidgeNew，合作模式 9v9，录制者 stormzhou 驾驶 Midway
- 录制时长 299.9 s；录制者 297.2 s 阵亡，replay 内无 BattleResults（阵亡后退出）
- 敌方 bot 中途岛（:Krabbe:）带小蒂姆（Tiny Tim）火箭 + BTD 俯冲轰炸机，
  其俯冲编队两度起飞均未完成投放（第一次 12 架全损）
- 完成投放的攻击共 9 次：己方 HVAR 火箭 ×2、鱼雷 ×4、俯冲 ×1；
  敌方小蒂姆 ×2（另有 1 次只打出 3 枚火箭、状态机未进 state 6）

## 文件清单

| 文件 | 内容 |
| --- | --- |
| `20261227_114438_PASA110-Midway_58_RidgeNew.wowsreplay` | replay 原文件 |
| `players.json` | 对局 meta + 18 名玩家（船、队伍、relation、ship_config、组件） |
| `squadron-spawns.json` | 全部编队生成事件（paramsID、parentID、架数、单机 HP、位置、初始状态、最近航母推断的归属） |
| `squadron-state-changes.json` | 全部编队状态机迁移（t、plane_id、from→to） |
| `projectiles.json` | 全部投射物组展开（bombParamsId、fallTime、squadronToTarget、火箭另有 attackPoint/dropDelay、每枚 impactPoint） |
| `damage-events.json` | 全部 604 条 DamageEvent（含 raw_args；注意个别 arg2 出现 27180 之类异常大值，疑似 parser 字段错位，勿直接当伤害） |
| `squadron-tracks.csv` | 编队质心轨迹（SquadronEvent add/update/remove/deactivate，581 行，约 2 s 一点） |
| `ship-positions.csv` | 每 5 s 全船位置/航向/血量快照（907 行） |
| `weapon-map.json` | paramsID → 机型/武器识别（依据与置信度） |
| `measurements.json` | Muse 测算的全部中间结果（状态时长、散布、地速、转向、飞机损失） |

## 坐标与状态机约定

- 坐标 1 unit = 30 m（x/z 为水平面，y 为高度，单位同为 unit）。
- 编队状态机（2026-12-26 希尔德布兰德测量同法）：state 3 = 巡航/待命，
  3→4 = 点击攻击、黄圈（pre）开始，4→5 = 黄圈结束、绿圈（aim）开始，
  5→6 = 点击投放、攻击子编队（state 7）分离。state 14 = 投放后返航，
  11/12/13 = 战斗机巡逻（CAP）。
- 因此 state 4 时长 = 黄圈/preTime（固定值）；state 5 时长 = 绿圈后到
  玩家/bot 点击投放的时间，只是绿圈总时长的**下限**，不是 aimTime 本身。
- 自身编队位置在本局 replay 中**有**记录（SquadronEvent 质心约 2 s 更新）；
  希尔德布兰德局里自身编队位置可能不进 replay，两者不要混为一谈。
  准星（reticle）尺寸、防空黑云位置、表速（指示空速）不进 replay。

## 已知结论（此前测量，勿因本局小样本轻易推翻）

- G1 飞机速度换算 `spdFactor = 4.0 m/s/节`（2026-12-26 希尔德 replay 核验后确认）
- G2 船/鱼雷换算 `KNOT = 2.6854 m/s/节`
- 希尔德布兰德鱼雷机黄扇面（pre）= 4.00 s（n=74）
- 希尔德布兰德炸弹黄圈 = 2.57 s（n=20）
- 希尔德布兰德炸弹落弹时间中位 = 1.54 s（1.04–1.80，n=20）

> ⚠️ 本局地速数据与 G1 存在冲突，见下方测算节末尾，请验算时优先核对这一项。

## 待测项

K2（攻击/扫射地速比例与前伸距 standOff）、K3（火箭机 pre/aim/steady 时长）、
K4（火箭飞行时间）、D2（俯冲表速掉速系数）、R1（salvoSize→准星半轴换算）、
R2（初始未缩圈大小 maxRadius）、M1（通用操纵常数：转向率/引擎时长）、
A2（持续防空秒伤缩放）。定义见 `docs/calibration-audit.md`。

## Muse 测算（待 Gemini 验算）

方法：状态机 3→4→5→投放时长按武器类型分开（bombParamsId 区分火箭/俯冲/鱼雷）；
fallTime 直接读投射物事件；落点散布由 impactPoint 相对质心/attackPoint 计算；
地速由 squadron-tracks 质心段（约 2 s，>30 u/s 的位置跳变已剔除）计算。
全部中间值在 `measurements.json`。

### 黄圈 preTime（state 4 时长）

| 机型 | n | 实测 | 模拟器现值 |
| --- | --- | --- | --- |
| 中途岛 HVAR 火箭机（己方） | 2 | **3.007 / 3.003 s** | preTime 1.5 |
| 中途岛小蒂姆火箭机（敌方 bot） | 3 | **2.987 / 2.984 / 3.01 s** | preTime 2.0 |
| 中途岛鱼雷机 AD-1（己方） | 4 | 3.98–4.01 s | preTime 4 ✓ |
| 中途岛俯冲轰炸机（己方，stock 编队） | 1 | **2.27 s** | diveBase preTime 3 |

绿圈后至投放（下限）：HVAR 1.17 / 0.43 s；小蒂姆 0.57 / 0.57 s；
鱼雷 2.01–3.99 s；俯冲 2.72 s。绿圈总时长与缩圈时长测不了（准星不进 replay，
且投放时刻是玩家选择）。旁证：HVAR 0.43 s 就投的那次落点散布中位半径 70 m，
1.17 s 投的那次 47 m，与「绿圈初期仍在缩圈」一致。

### fallTime / 火箭飞行时间（K4）

| 武器 | n（组） | fallTime | 备注 |
| --- | --- | --- | --- |
| HVAR 火箭 | 20 | **0.189–0.190 s** | 模拟器统一 flightTime 0.38 |
| 小蒂姆火箭 | 13 | **0.495–0.498 s** | 同上 |
| HE 俯冲炸弹 | 2 | **1.669 s** | 6 枚，单次攻击 |
| 航空鱼雷（落水） | 4 | 0.921–1.004 s，中位 0.95 | |

火箭事件的 `dropDelay`：HVAR 恒为 3.47 s（≈ firingDelay 3.5）；
小蒂姆各组 4.29–4.86 s（首组 4.857，模拟器 firingDelay 5.0）。
以「事件时刻 + dropDelay + fallTime」估首组命中时刻，HVAR 为 92.55 s，
DamageEvent 实际出现在 92.77 s（差 0.22 s，约一个服务器 tick 量级），
语义基本成立。

### K2 扫射距离与地速

- 点击投放时子编队到 attackPoint 距离：HVAR ≈ 1.43–1.45 km，
  小蒂姆 ≈ 2.32–2.33 km（squadronToTarget 水平模长 1.47–1.49 / 2.34–2.35 km）。
- 估算火箭离机时刻（事件 + dropDelay）子编队到 attackPoint：
  HVAR **572–576 m**，小蒂姆 **1159–1172 m**。模拟器 standOff 260 m 与此
  定义不同、数值也差很多，需重新对齐定义后再改。
- 扫射段（state 7）质心地速：HVAR 7.5–8.9 u/s，小蒂姆 7.45–8.67 u/s；
  巡航段（state 3）中位 HVAR 16.22 u/s、小蒂姆 15.61 u/s。
  扫射/巡航地速比 ≈ **0.48–0.51**（模拟器 strafeSpeedFactor 0.17/0.13，
  定义含 standOff 折算，不可直接替换）。

### 落点散布

- HVAR（30 枚 ×2）：半径中位 47 / 70 m，最大 114–121 m；
  沿航向 extent 约 ±85 m，横向 −114…+120 m。含 3 机编队间距与齐射拖尾，
  不是单个准星尺寸（R1/R2 仍测不了，只能作量级旁证）。
- 小蒂姆（9 枚 ×2）：半径中位 77 / 108 m，最大 102 / 273 m（第二次有离群点）。
- 俯冲炸弹（6 枚）：半径中位 47 m，最大 74 m；沿航向 −56…+73 m，
  横向仅 ±16 m，椭圆长轴沿航向，与 dive.js minRadius [17.6, 74.5] 量级一致。
- 鱼雷（4 枚 ×4）：入水点成横排，横向总宽 84–105 m，沿航向 extent ≈ 0。

### 攻击地速比（D1/D2 旁证）

- 俯冲子编队 state 7 仅 1 个可用段：9.27 u/s；母编队巡航中位 12.02 u/s，
  比值 ≈ 0.77（单段、含俯冲起始，不可靠）。投弹后爬升段 2.0–4.5 u/s，
  返航加速到 13.3–14.5 u/s。
- D2（表速掉速系数）测不了：replay 无指示空速，只有地速。

### M1 / A2 / R2

- M1：state 3 航向变化率 p90 约 17–26°/s（2 s 采样、玩家输入未知，
  不是满舵转向率）；CAP 战斗机盘旋中位 43.2°/s。引擎 boost 时长不进 replay。
- A2：飞机损失有逐架归属（measurements.json `plane_deaths_*`），
  如敌方 BTD 编队 12 架全损（7 架死于 Châteaurenault、5 架死于己方中途岛防空）
  而未投放；但持续防空与黑云伤害在 replay 中不可分，秒伤缩放测不了。
- R2：初始圈大小测不了（准星不进 replay）。

### ⚠️ 与 G1 的冲突（请优先验算）

本局编队巡航地速（质心段中位）换算结果：

| 编队 | 地速 u/s | @2.6854 → 节 | @4.0 → 节 | 巡航表速（模拟器数据） |
| --- | --- | --- | --- | --- |
| 敌方 BTD 俯冲（恒速段 n=26） | 11.70 | **130.8** | 87.8 | 131 |
| 敌方小蒂姆火箭 | 15.61 | **174.3** | 117.0 | 176 |
| 己方 HVAR 火箭 | 16.22 | **181.2** | 121.7 | 176（minSpd 146） |
| 己方俯冲（stock） | 12.02 | 134.3 | 90.2 | 约 131 |
| CAP 战斗机 | 21.38 | 238.8 | 160.3 | — |

同局船速段复核支持 1 unit = 30 m、KNOT = 2.6854（如 Marceau 极速段
4.95 u/s → 55.3 节）。按 4.0 换算，上述飞机表速全部低于各自 minSpd，
不可能；按 2.6854 则与巡航表速逐项吻合。这与 2026-12-26 希尔德布兰德
「巡航 22.6 u/s @174 节 → 约 3.9」的结论直接冲突——一种可能是当时测到的
22.6 u/s 实际是 CAP 战斗机（本局 CAP 为 21.4 u/s）或位置跳变段。
**在复核希尔德原始轨迹之前，不要改模拟器 spdFactor**；本节只报告冲突与证据。
