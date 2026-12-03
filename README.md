# TypeScript 与 DOM 学习笔记

## DOM 实践

教材统一使用三个文件。`tips.ts` 存步骤、文案、规则和气泡设定，`step-progress.ts` 放校验、推进、定位和事件监听，`index.ts` 调用引导入口。[文件分工与旧版迁移](notes/phase-2-rules.md#文件分工) · [配置示例](examples/tips.ts) · [方法示例](examples/step-progress.ts)

第 2 阶段有两篇操作笔记。第一篇完成第 4 步的点击自动推进，第二篇用一个正则 `/\S/` 判断文本框里有没有非空白字符，并单独讲解单选、复选和 AND／OR 组合。每篇都有可直接复制的代码和验收步骤。[按任务打开教程](notes/phase-2-rules.md)

气泡显示在目标四周放得下且空间最大的一侧，并列时依次选下、左、上、右。滚动和普通缩放都只移动原有气泡。只有缩放后四边都放不下时才清空遮罩，之后滚动也会保留这个状态。[Bubble 四向定位与滚动监听](notes/bubble-position-and-scroll.md)

## 学习资料

- [TypeScript 快速上手（PDF）](materials/TypeScript%20快速上手.pdf)
- [装饰器（Markdown）](materials/装饰器.md)
- [装饰器（PDF）](materials/装饰器.pdf)
