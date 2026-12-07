# TypeScript 与 DOM 学习笔记

## DOM 实践

第三阶段学习怎样按 URL 限定引导、点击指定按钮启动、结束后清理并再次启动。配有可在本机运行的两步示例。[第三阶段 · Set、Start、End](notes/phase-3-set-start-end.md)

想先读懂步内验证，可以从第 5 步的输入看起。简化版给出完整方法和可直接复制的文件。[Progress 简化笔记](notes/step-progress-simple.md)

第 4 步点预览后自动前进，第 5 步输入达标后点「次へ」才前进。教程从步骤配置写到按钮点击，涵盖独立单选组、复选框和 AND／OR。正文提供可复制的完整方法和 `step-progress.ts` 全文。[打开验证与下一步教程](notes/phase-2-rules.md)

`tips.ts` 存配置和选择器，`step-progress.ts` 提供规则判断。原来的 `index.ts` 通过 `bindProgress(step)` 接回按钮和切步。[配置示例](examples/tips.ts) · [完整方法文件](examples/step-progress.ts)

气泡显示在目标四周放得下且空间最大的一侧，并列时依次选下、左、上、右。滚动和普通缩放都只移动原有气泡。只有缩放后四边都放不下时才清空遮罩，之后滚动也会保留这个状态。[Bubble 四向定位与滚动监听](notes/bubble-position-and-scroll.md)

## 学习资料

- [TypeScript 快速上手（PDF）](materials/TypeScript%20快速上手.pdf)
- [装饰器（Markdown）](materials/装饰器.md)
- [装饰器（PDF）](materials/装饰器.pdf)
