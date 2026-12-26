# 鱼雷机训练场 · Torpedo Run

[在线训练](https://zhouxf53.github.io/wows-torpedo-sim/) · [开发交接 / Handoff](HANDOFF.md)

独立的网页版鱼雷机进场练习，参考《战舰世界》PC 版的操作习惯。可以直接用支持 WebGL 2 的桌面浏览器打开 `index.html`，保留同目录下的脚本、样式和 assets 文件夹即可。无需构建或外部网络请求。手机建议横屏。

## 第一轮怎么飞

1. 选择默认的列克星敦 TBF 和直航的大和，打开提前量提示和投放跟随。也可以先观看直航演示。
2. 开始训练后尽早单击左键。黄标准备阶段保持直飞，绿标出现后仍可继续收窄散布。
3. 目标从左向右横穿。对准目标前方的菱形，等到“现在投放”时再次单击。默认进场不转向、不变速，约第 8.4 秒投放可命中。
4. 鱼雷入水后要走完解锁距离。黄线以内撞船是哑弹，白三角表示已解锁。看完结算后，按 Enter 立刻重练。
5. 关闭提前量提示，试着独立判断投放时机。换不同航速、目标舰或勾选目标机动，练习修正航向。

## 操作

| 输入 | 操作 |
| --- | --- |
| A / D 或左右方向键 | 按住转向，松开后回正机翼 |
| 鼠标左右移动 | 微调航向。进入画面后先移到中央激活，停下即停止输入 |
| W / S 或上下方向键 | 按住加速或减速，共用引擎能量，松开恢复巡航并回充 |
| 左键 / 空格 | 开始攻击，变绿后再次按下投放 |
| 按住右键拖动 | 环视，松开恢复追尾视角 |
| R | 使用一次发动机冷却 |
| F | 返航，回到任务选择 |
| C | 投放后切换编队和弹药跟随视角 |
| Enter | 重新进场 |
| Esc | 暂停、设置或继续 |
| M | 切换鼠标锁定，浏览器支持时可用 |
| 触屏 | 拖动微调，按住方向或加减速按钮，点击攻击按钮 |

## 参数与范围

| 训练配置 | 每次攻击 | 航速 | 解锁距离 | 射程 | 单发基础伤害 |
| --- | --- | --- | --- | --- | --- |
| 列克星敦 TBF · Mk.13-2 | 2 枚 | 35 节 | 376 m | 3.5 km | 6,467 |
| 自定义 TBF · BT 1000 | 3 枚 | 55 节 | 591 m | 3 km | 4,533 |

默认配置采用 [Lexington 初始鱼雷机资料](https://wiki.worldofwarships.com/Ship:Lexington)中的攻击小队和武器数值。巡航 120 节，极速 155 节。第二套保留旧版混合参数，供高速鱼雷练习。另保留 Ta 152C 轰炸练习。

操作参考 [Aircraft](https://wiki.worldofwarships.com/Ship:Aircraft)、[Controls](https://wiki.worldofwarships.com/Ship:Controls) 和 [How It Works 讲解](https://wiki.worldofwarships.com/Ship:Transcript_of_Video_%22How_It_Works:_New_Carriers_Gameplay%22)。训练场截取一次攻击小队进场到投放结算的过程。4 秒准备、10 秒投放窗口、转向响应、引擎消耗、时间压缩、目标规避和伤害均为训练近似。防空仅有视觉效果。菱形提示按目标当前航向和航速估算，无法预知转向。演示始终使用直航目标。

## 验证与开发

在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，用支持 WebGL 2 的浏览器打开 [测试页](http://127.0.0.1:8000/tests/)。测试覆盖转向、变速、瞄准、解锁、哑弹、命中、重试及多种目标和航速。更多操作和已知限制见 [HANDOFF.md](HANDOFF.md)。

## TODO

- [ ] **大和号外观重做**。依据历史资料重建舰体线型、舰桥、主炮塔、甲板与烟囱细节，改善舰体材质和烟雾。保留 263 m × 38.9 m 的训练尺度并验证受击判定和跟随镜头。仅使用原创或授权素材。

## 素材

- Three.js r186 来自原仓库内嵌包，见 [MIT 许可证](assets/three.LICENSE.txt)。
- 天空贴图取自 Greg Zaal 与 Jarod Guest 的 [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky)，Poly Haven CC0。缩放、裁切并内嵌以支持离线打开。

非官方个人训练项目，与 Wargaming 无关联。
