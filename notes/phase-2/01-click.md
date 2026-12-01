# 任务 1 · 第 4 步点击指定元素，自动进入第 5 步

完成后，第 4 步显示气泡，用户点击这一步原本指向的元素，页面执行自己的点击处理，然后引导进入第 5 步。这个气泡里没有「次へ」。

## 1. 先确定配置的两件事

| 字段 | 回答的问题 | 第 4 步 |
| --- | --- | --- |
| `rule` | 用户完成了什么才算达标？ | 点过本步目标 |
| `advanceOn` | 达标后由谁推进？ | `ruleMatch` 自动推进 |

`nextButton` 表示显示「次へ」，条件只决定它能不能点。`ruleMatch` 表示隐藏「次へ」，本步相关操作让条件成立后自动推进。判断函数只报告结果，两种推进方式共用它。每一步独立配置。只有同一步明确需要多个条件时，才用 `and` 或 `or` 组合该步的 `rule`。

## 2. 新建规则文件，先读懂点击分支

在 `tips.ts` 旁新增 `step-progress.ts`。配套文件可以直接使用。想分两篇手写时，本篇先录入第 1–49 行，暂略第 3 行的输入类型，接下面的点击分支，然后接第 89–96 行收尾。到这里就可以独立编译和验证点击。[打开配套文件](../../examples/step-progress.ts)

```ts
case 'click': {
  let clicked = false;
  listen('click', event => {
    const target = control();
    if (target !== null && event.composedPath().includes(target)) {
      clicked = true;
      refresh(true);
    }
  });
  return () => clicked;
}
```

`clicked` 是当前步骤的一条点击条件自己的状态。监听器先取本步目标，再看它是否在这次点击的传播路径里，所以点击目标里的文字或图标也算。进入下一步时旧监听被取消，新的一步从自己的初始状态开始。

`observeStepRule(rule, getStepTarget, signal, report)` 返回一个可以随时复查条件的函数。`enter` 用于读取初始状态，`refresh` 用于同步显示，`action` 表示本步目标上发生了相关操作，页面本轮事件处理结束后已复查。这样折叠面板的点击处理能先执行。只有 `action` 可以触发自动推进。[查看通知和取消监听的实现](../../examples/step-progress.ts#L18-L36)

## 3. 在 `tips.ts` 接入新类型，只迁移第 4 步

找到原来的 `type Steps`。如果它在 `index.ts` 顶部，就把这一段移到 `tips.ts` 的 `const tips` 前面，原来只供它使用的规则类型也一起移过去。如果已经在 `tips.ts`，就在原处修改。把声明改名为 `export type LegacyStep`，保留原有成员。在 `tips.ts` 顶部加一行导入。

```ts
import type { StepProgress } from './step-progress';
```

在 `LegacyStep` 下面加回供其他文件使用的 `Steps` 类型。旧步骤继续使用自己的校验。一旦写了 `advanceOn`，由它统一决定是否显示按钮，TypeScript 会拦住同一步里冲突的 `stepButtonEnable`。

```ts
export type Steps =
  | (LegacyStep & { advanceOn?: never })
  | (Omit<LegacyStep, 'rule' | 'stepButtonEnable'> & StepProgress & {
      stepButtonEnable?: never;
    });
```

找到 `tips.steps` 中 `id: 4` 的对象，删掉这一项里的 `stepButtonEnable` 和原 `rule`，填下面两行。原来的 `selector`、文案、气泡位置照用。若 `steps` 数组还没有类型约束，可在它的结束方括号写 `] satisfies Steps[],`。

```ts
rule: { type: 'click' },
advanceOn: 'ruleMatch',
```

## 4. 在 `index.ts` 接上气泡和居中弹窗

把原来的 `tips` 导入改为下面两行。如果原来的步骤数组只写了 `const steps = tips.steps`，在原处补为 `const steps: Steps[] = tips.steps`，让切步函数按统一的步骤类型读取配置。

```ts
import tips, { type LegacyStep, type Steps } from './tips';
import { observeStepRule } from './step-progress';
```

把 `showsNext` 加在和 `createBubble`、`createPopup` 同一作用域，那里可以读到 `steps` 和 `currentStep`。找到 `createBubble()` 和 `createPopup()` 中决定是否 `append(..., stepButton)` 的两个 `if`，把它们的条件都替换成 `showsNext(steps[currentStep])`。保留两个分支各自原来的 `append`。

```ts
const showsNext = (step: Steps): boolean =>
  step.advanceOn === undefined
    ? step.stepButtonEnable === true
    : step.advanceOn === 'nextButton';
```

在现有 `ruleController` 声明附近加下面两项。`readCurrentRule` 留给按钮在用户点击时复查。`setNextEnabled` 只负责把结果反映到按钮上。

```ts
let readCurrentRule: (() => boolean) | undefined;

const setNextEnabled = (enabled: boolean): void => {
  stepButton.disabled = !enabled;
  stepButton.style.backgroundColor = enabled ? 'rgb(88 161 255)' : 'gray';
};
```

## 5. 每次切换步骤，只给新步骤绑定一次规则

保留原来的 `buttonValidation(step, target)`，把它的 `step` 参数类型从 `Steps` 改为 `LegacyStep`，函数体继续服务尚未迁移的步骤。在它与 `proceedToStep` 之间加入下面的 `bindProgress`。如果你用的是之前笔记里的单参数旧函数，这里的旧调用也写成 `buttonValidation(step)`。

```ts
const bindProgress = (step: Steps, target: HTMLElement | null): void => {
  readCurrentRule = undefined;
  if (step.advanceOn === undefined) {
    buttonValidation(step, target);
    return;
  }

  ruleController = new AbortController();
  const signal = ruleController.signal;
  const getStepTarget = (): HTMLElement | null => {
    if (target?.isConnected) return target;
    return step.selector ? document.querySelector<HTMLElement>(step.selector) : null;
  };
  readCurrentRule = observeStepRule(step.rule, getStepTarget, signal, (matched, reason) => {
    if (step.advanceOn === 'nextButton') {
      setNextEnabled(matched);
    } else if (reason === 'action' && matched && !signal.aborted) {
      proceedToStep(currentStep + 1);
    }
  });
};
```

`target` 是 `proceedToStep` 已经用本步原有 `selector` 找到的元素。如果页面重建了它，`getStepTarget()` 再按原来的表达式取一次。第 4、5 步都直接用本步目标。只有某条规则确实要监听另一个元素时，才在那条规则上提供可选的 `target`。

在 `proceedToStep(index)` 里按顺序改三处。

1. 在函数体第一行写 `ruleController?.abort();`，然后继续原有的越界检查和 `cleanUp()`。
2. 保留 `currentStep = index`、标题和文案更新。删掉这里原先直接调用 `buttonValidation(...)` 的一行。
3. 在函数末尾原有的 `updateBox(updatedMask, target);` **之后**加 `bindProgress(step, target);`。此时本步的气泡或弹窗已创建，可以同步按钮初始状态。

`cleanUp()` 里保留 `ruleController?.abort()`。窗口 `resize` 时仍只调用原来的遮罩和气泡重绘。把绑定放在切步处，可以避免重绘清掉本步已经记录的点击。

最后找到原来的 `stepButton.addEventListener('click', ...)`，用下面这段替换整个监听。这个入口会复查当前规则。关闭按钮照旧调用 `cleanUp()`。

```ts
stepButton.addEventListener('click', () => {
  if (ruleController?.signal.aborted || steps[currentStep].advanceOn === 'ruleMatch') return;
  if (readCurrentRule) {
    const matched = readCurrentRule();
    setNextEnabled(matched);
    if (!matched) return;
  } else if (stepButton.disabled) {
    return;
  }
  proceedToStep(currentStep + 1);
});
```

## 6. 在页面上验收

1. 进入第 4 步，确认气泡没有「次へ」。点页面上可操作的其他元素，步骤仍是 4。
2. 点击本步目标，或点击它内部的图标。页面原来的点击行为照常执行，引导只前进一次，停在第 5 步。
3. 临时只把第 4 步的 `advanceOn` 改为 `'nextButton'`。重新进入时按钮禁用。点目标后按钮启用，仍是第 4 步。调整窗口大小后仍可点击「次へ」进入第 5 步。验完把这一项改回 `'ruleMatch'`。

接着配置第 5 步的输入规则。[任务 2 · 文本输入合格后按「次へ」](02-input.md)
