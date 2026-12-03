# TypeScript 与 DOM 学习笔记

## DOM 实践

从第 4 步点击预览、第 5 步输入，到单选、复选和 AND／OR，整套判断和按钮接入写在同一篇。代码可直接复制，每段后都有可跳过的独立练习。[打开网页操作引导完整教程](notes/phase-2-rules.md)

`tips.ts` 存步骤、原有选择器和设定，`step-progress.ts` 放判断、推进、定位和监听，`index.ts` 调用原来的启动入口。[配置示例](examples/tips.ts) · [方法示例](examples/step-progress.ts)

气泡显示在目标四周放得下且空间最大的一侧，并列时依次选下、左、上、右。滚动和普通缩放都只移动原有气泡。只有缩放后四边都放不下时才清空遮罩，之后滚动也会保留这个状态。[Bubble 四向定位与滚动监听](notes/bubble-position-and-scroll.md)

## 学习资料

- [TypeScript 快速上手（PDF）](materials/TypeScript%20快速上手.pdf)
- [装饰器（Markdown）](materials/装饰器.md)
- [装饰器（PDF）](materials/装饰器.pdf)
