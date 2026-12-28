# 俯冲轰炸训练

## 第一次进场

[打开近距轰炸练习](https://zhouxf53.github.io/wows-torpedo-sim/?mode=dive&range=short)，选择 **俯冲轰炸机 → 中途岛 → 大和 → 舰艏 → 近距**，关闭目标机动，打开提前量提示。先观看一次演示，再自己飞。

1. 顺着舰体长轴接近，先对正航线。让舰艏朝着你，这样狭长椭圆能覆盖更多甲板。
2. 看到开始攻击的提示后单击左键。短程示范在第 1.5 秒开始。中途岛的飞机会先爬升，再压低机头。黄框逐渐收束，尚不能投弹。
3. 绿框表示允许投放。白菱形表示按当前舰速和航向估算的未来舰心。让椭圆套住白菱形，再次单击。示范在攻击开始约 5.65 秒后投放。对准当下的舰心通常会落在船尾。
4. 落点图中舰艏固定朝右，绿色为接触，黄色为核心区，橙红色为落水。偏差很大的落点会显示在图边，偏差文字仍使用原始距离。直接伤害与后续起火伤害分开结算。
5. 按 Enter 再飞一次。换成舰艉追击、侧舷横穿或更高舰速，观察相同的投弹时机如何改变落点。熟悉后关闭提示。

鱼雷训练的黄色解锁区、航迹线和上浮距离只对鱼雷有效。俯冲轰炸没有水下航行阶段。支持螺旋投弹：爬升期按 S 减速并配合 A / D 可大幅压弯航向，进入绿框后松开 A / D、仅靠鼠标持续转向跟踪规避目标，同时保持椭圆继续收束；投出后改变航向不会移动炸弹。开启“目标机动”后，靶舰进入对空侦察距离即主动转向（躲避轰炸拉横船、躲避鱼雷转艏/艉梳雷）并配合变速规避。

## 练习配置

| 编队 | 机数 × 挂载 | 弹种 | 单发最大伤害 | 训练中的区别 |
| --- | --- | --- | ---: | --- |
| [列克星敦 · SB2C](https://wiki.worldofwarships.com/Ship:Lexington) | 3 × 2 | AN-M65 HE | 9,200 | 53 mm 穿深，优先瞄准大和两端 |
| [中途岛 · BTD](https://wiki.worldofwarships.com/Ship:Midway) | 3 × 2 | AN-M66 HE | 11,200 | 67 mm 穿深，可击穿大和中段甲板 |
| [白龙 · J5N](https://wiki.worldofwarships.com/Ship:Hakury%C5%AB) | 3 × 1 | Type 99 No. 80 Mk. 5 AP | 6,800 | 先爬升，注意拉起前的入射角 |
| [里希特霍芬 · Ta 152C](https://wiki.worldofwarships.com/Ship:Manfred_von_Richthofen) | 3 × 1 | PC 1000 AP | 8,800 | 高空直接俯冲，修正航向的余地小 |
| [希尔德布兰德 · Ta 152C](https://wiki.worldofwarships.com/Ship:Hildebrand) | 6 × 1 | PC 1000 HE | 13,700 | 保留原训练场的圆形缩圈和后段扩散练习 |

表中前三艘十级航母的机型数据取自[本仓库 PC 航母资料](../data/README.md)的研发型配置。希尔德布兰德是搭载航空中队的巡洋舰，使用独立练习配置，圆形准星取自原项目的训练设定。各机型使用简化的共用机身，国籍标识和挂载会变化。

## 参考资料与模拟边界

- [Wargaming 的航母操作介绍](https://store.steampowered.com/news/posts/?appids=552990&enddate=1548962733)和[官方教学视频文字稿](https://wiki.worldofwarships.com/Ship:Transcript_of_Video_%22How_It_Works:_New_Carriers_Gameplay%22)说明了两次单击、爬升与俯冲、准星变色、限时投放，以及高度、速度和俯仰对落点的影响。
- [0.8.4 更新说明](https://wiki.worldofwarships.com/Ship:Update_0.8.4)介绍 HE 椭圆收窄、沿长轴拉长、边缘散布和准备阶段开始瞄准。[0.9.6 更新说明](https://wiki.worldofwarships.com/Ship:Update_0.9.6)介绍德国航母的高空直接俯冲。[飞机类型说明](https://wiki.worldofwarships.com/Ship:Aircraft)区分水平、跳弹和俯冲轰炸。本练习没有把水平或跳弹轰炸套进俯冲模型。
- [大和](https://wiki.worldofwarships.com/Ship:Yamato)、[塞勒姆](https://wiki.worldofwarships.com/Ship:Salem)和[岛风](https://wiki.worldofwarships.com/Ship:Shimakaze)的甲板/两端厚度分别采用 57/32、30/27 和 19/19 mm。[伤害机制](https://wiki.worldofwarships.com/Ship:Damage_Saturation)与[起火机制](https://wiki.worldofwarships.com/Ship:Fire)用于设定命中类别、伤害比例和持续伤害。
- 训练假设集中在 `dive.js`。普通俯冲使用 3 秒准备、5.5 秒窗口，里希特霍芬使用 1.7 秒准备、4.5 秒窗口。舰艏、舰艉和横穿分别按目标朝向初始化。只有演示模式会自动开始和投放。
- 轨迹、机动上限、时间压缩、椭圆半轴和散布密度为训练近似。准星和释放用同一组世界坐标。白菱形按匀速直航估计，不会预读目标规避。入射角从水平甲板量起，90° 表示垂直。
- AP 以入射角和简化的甲板、核心区判断跳弹、未击穿、过穿、击穿和核心区。过穿、普通击穿和核心区按 10%、33% 和 100% 标称伤害结算。模型不逐层追踪引信、装甲、模块和饱和。白龙穿深为官方 351mm；内部装甲和 30° 跳弹切点为训练设定。
- HE 直接伤害需要穿透相应区域。按十级目标的 0.5005 抗火系数修正点火概率，每个区域最多一处火灾，每秒损失最大生命值的 0.3%。训练不模拟损管、灭火技能或升级品。
