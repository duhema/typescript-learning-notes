# 准备 · 把规则接到现有「次へ」按钮

这部分和任务 1 一起做，完成后就能在页面上走通第一个点击步骤。准备只做一次。以后加单选或文本任务时，都会使用这里接好的同一个按钮。

## 1. 在两个现有文件旁新建 step-rule.ts

在和 `tips.ts`、`index.ts` 相同的目录新建 `step-rule.ts`。先放入两段共用代码，中间留一个空行给任务 1。链接会定位到示例文件的对应行。

1. 复制从 `export type StepRule` 到 `const clicked = new Set<StepRule>();` 的这一段，包含这两行。它定义可配置的规则、查找控件的方法，以及本步骤的点击记录。[类型和函数开头，第 1～24 行](../../examples/step-rule.ts#L1-L24)
2. 空一行，再复制从 `const getScope` 到文件最后 `};` 的一段。它用本步的 `selector` 找目标，处理 `click`、`input`、`change` 和 `reset`，并统一更新 `button.disabled` 与颜色。[事件监听和按钮更新，第 62～101 行](../../examples/step-rule.ts#L62-L101)

任务 1 会在中间补入 `rememberClick` 和 `matchesRule`。如果你已有这两个函数，沿用现有文件即可。

## 2. 在 tips.ts 给步骤配置加类型检查

把 `index.ts` 顶部原有的 `type Steps = { ... }` 剪切到 `tips.ts` 的 `const tips` 前面，在 `type Steps` 前加 `export`。将这个类型里的旧 `rule?: ...` 属性整项替换成 `rule?: StepRule;`。`tips.ts` 文件顶部加一行导入。

```ts
import type { StepRule } from './step-rule';
```

找到 `tips` 里的 `steps: [`，把这个数组结尾的 `],` 改成 `] satisfies Steps[],`。这样 TypeScript 会逐个步骤检查 `rule` 的字段。[TypeScript 关于 satisfies 的说明](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator)

现有数组里的旧规则也要换成新的对象形式，第一次编译前一起处理。下面的 `color` 代表原配置中已有的组名。

| 在现有步骤找到 | 改成 |
| --- | --- |
| `rule: 'click'` 或 `rule: 'click' as const` | `rule: { type: 'click' }` |
| 单个控件的 `rule: { checked: true }` 或 `false` | 增加 `type: 'checked'`，保留该步需要的 `checked` 布尔值 |
| 表示「本组任选一个」的 `rule: { radioSelector: 'color', checked: true }` | `rule: { type: 'radio', name: 'color' }`，把原组名原样填入 `name` |

## 3. 在 index.ts 替换旧的校验入口

把原来导入 `tips` 的那一行换成以下两行。

```ts
import tips, { type Steps } from './tips';
import { bindStepRule } from './step-rule';
```

在 `start` 里面搜索 `const buttonValidation =`。从这一行到该函数的结束 `};`，整体换成下面五行。旧函数里的 `isClickRule`、`querySelectorAll()`、`change` 监听以及直接设置按钮颜色的代码一并移出。`ruleController` 使用 `start` 中已有的 `let ruleController: AbortController | undefined;`。

```ts
const buttonValidation = (step: Steps): void => {
  ruleController?.abort();
  ruleController = new AbortController();
  bindStepRule(step.rule, step.selector, stepButton, ruleController.signal);
};
```

在 `proceedToStep(index)` 中找到 `currentStep = index;`。紧跟它的 `buttonValidation(step, target);` 改为 `buttonValidation(step);`。后面的 `updateMask(target)`、`updateBox(..., target)` 仍要用到这里的 `target`。

## 4. 给切步和关闭各留一个入口

找到已有的 `stepButton.addEventListener('click', ...)`，把回调里直接执行的 `proceedToStep(currentStep + 1);` 改成下面三行。

```ts
if (!stepButton.disabled) {
  proceedToStep(currentStep + 1);
}
```

核对 `cleanUp()` 里面有 `ruleController?.abort();`。换步和关闭时撤掉旧监听，上一组控件就无法再改写这个按钮。`handleResize()` 负责重画布局，绑定规则只在进入步骤时做一次。

现在打开任务 1，补好两个函数再编译。第一次手动验收会先走过一个没有 `rule` 的说明步骤，再走一个需要点击的步骤。[继续做任务 1](01-click.md)
