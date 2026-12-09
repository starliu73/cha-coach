# CHA·Coach — AI 健康教练论文交互式解读

基于 Google Research 论文 *Personalized coaching via coachable health age and counterfactual wearable trajectories*（arXiv:2611.08568v1）的交互式科普网页。

**在线预览**：https://starliu73.github.io/cha-coach/

## 内容

把论文的核心机制做成可交互的展示：

- **CHA 健康年龄计算器**：拖动静息心率、步数、睡眠、AZM 滑块，实时计算可教练健康年龄（Coachable Health Age）与 ΔAge。
- **SensorWM 世界模型**：编码器 → 行动条件转移算子 → 解码器的结构说明，以及 R² / AUROC 对比图表。
- **反事实模拟器**：切换「依从性高/低」用户画像与三条行为路径，查看 12 周健康年龄轨迹推演、收益 ΔCHA、努力成本 E 与得分 score。
- **盲评结果**：教练与临床医生的配对偏好、各评分维度对比、五种行为画像胜率。
- **局限与转化意义**、**技术速览一卡通**。

## 运行

纯静态站点，无构建步骤、无外部依赖。直接双击 `index.html`，或在本目录启动任意静态服务器：

```bash
python -m http.server 8000
```

然后访问 http://localhost:8000 。

## 技术

原生 HTML + CSS + JavaScript，SVG 动态绘制图表，无框架、无 CDN。

## 来源与声明

论文：Lee, S. A., Esmaeilpour, Z., et al. arXiv:2611.08568v1 [q-bio.QM], 2026。论文 CC BY 4.0 开放获取，插图引自原文。

本页为科普演示，数据来自原论文，非医疗建议。
