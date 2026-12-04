# 网页操作引导 · 验证本步并进入下一步

第 4 步点中预览目标，页面处理点击后，引导自动进入第 5 步。第 5 步输入「山」，「次へ」亮起，但人还在第 5 步。删到只剩空白，按钮熄灭。再次输入合格文字，点「次へ」才进入第 6 步。

| 要解决的问题 | 去哪里找 |
| --- | --- |
| 每步查哪个控件，达标后怎么走 | 第 1 节，`tips.ts` 的步骤配置 |
| 点击、正则、单选、复选、AND／OR 怎么判断 | 第 2 节，`step-progress.ts` 的完整验证代码 |
| 进入一步、更新按钮、点击前复查、换步时结束监听 | 第 3 节，`index.ts` 的旧版接线 |
| 整份复制 `step-progress.ts` | 第 4 节，公开示例全文，也可[直接打开纯文本](https://raw.githubusercontent.com/duhema/typescript-learning-notes/codex/initial/examples/step-progress.ts) |

## 1. 在 tips.ts 配置每一步

在步骤表里找到对应的 `id`。`rule` 回答“这一步要做成什么”，`advanceOn` 回答“达标后自动走，还是等我点按钮”。下面的短块可以贴进对应的步骤对象。保留原有 `selector` 的每个字符，以及原标题、文案和遮罩设定。[打开配置源文件](../examples/tips.ts)

**第 4 步 · 点击后自动前进。** 搜 `id: 4,`，把本步的 `rule` 和推进字段换成这两行。旧字段叫 `stepButtonEnable` 时，用 `advanceOn` 替换它。点目标本身或目标里的图标都算。

```ts
rule: { type: 'click' },
advanceOn: 'ruleMatch',
```

**第 5 步 · 输入后等「次へ」。** 搜 `id: 5,`。正则 `/\S/` 表示至少有一个非空白字符。键入、粘贴和删除都按输入框现在的值判断。

```ts
rule: { type: 'input', pattern: /\S/ },
advanceOn: 'nextButton',
```

**第 6、7、8 步 · 颜色、字体、印刷方式。** 依次搜 `id: 6,`、`id: 7,` 和 `id: 8,`。三步各自配置单选，分别检查自己的组。已有组名的项目，在每步原来的 `rule: {` 下加 `type: 'radio',`，保留该步的 `name` 和 `checked: true`。旧键仍叫 `radioSelector` 时，只把键改为 `name`，右边的组名逐字保留。三步的推进字段都设为 `advanceOn: 'nextButton'`。

如果本步 `selector` 已指向单独一组，且规则里原本就没有组名，可以直接贴下面两项。默认勾着的 `value=""` 是占位项。勾上有值的选项，按钮才亮。

```ts
rule: { type: 'radio' },
advanceOn: 'nextButton',
```

例如颜色已经选好，但字体仍选着空值，进入字体步骤时按钮仍然禁用。

**复选框 · 勾一个或两个都通过。** 找到检查复选框的那一步，在本步配置下面两项。组名的用法与单选相同。勾 A、勾 B、取消 A，按钮都亮。再取消 B，按钮熄灭。

```ts
rule: { type: 'checkbox' },
advanceOn: 'nextButton',
```

**AND／OR · 只组合这一步列出的条件。** 下面是一个独立组合步骤，用公开示例的预览按钮和文本框演示。`target` 指定单条条件的控件。单条条件省略 `target` 时，沿用这一步的 `selector`。

```ts
rule: {
  type: 'and',
  rules: [
    { type: 'click', target: '#preview' },
    { type: 'input', target: '#text', pattern: /\S/ },
  ],
},
advanceOn: 'nextButton',
```

用 `'and'` 时，点过预览且文字当前合格，按钮才亮。只把 `'and'` 改成 `'or'`，两条满足任意一条就亮。普通说明步骤可省略 `rule`，只设 `advanceOn: 'nextButton'`。要实现先点目标、再手动前进，就把点击规则与 `'nextButton'` 放在同一步。

<details>
<summary>需要补齐类型时，展开复制 tips.ts 的完整步骤类型和按钮颜色</summary>

在 `tips.ts` 搜 `export type ChoiceRule` 到 `export const nextButtonColors` 的结束 `};`。仓库示例使用下面整段。已有自己的 `Steps` 扩展字段时，只补缺少的 `rule`、`advanceOn` 和规则类型。步骤数组可在结束方括号后写 `satisfies Steps[]`，让编辑器核对各步字段。

```ts
export type ChoiceRule = {
  type: 'radio' | 'checkbox';
  name?: string; // 一个容器里有多组时，只查这个 name。
  checked?: boolean; // 默认要求至少勾一个有值的选项。写 false 表示要求全部取消。
  target?: string; // 只指定这一条条件的控件。省略时沿用本步的 selector。
};

export type ControlRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; pattern: RegExp; target?: string }
  | ChoiceRule;

// 只有当前步骤明确列出多条条件时，才用 and 或 or 组合它们。
export type StepRule = ControlRule | { type: 'and' | 'or'; rules: StepRule[] };

export type Steps = {
  id: number;
  title: string;
  message: string;
  selector?: string; // 本步原有的目标选择器。
  maskEnable: boolean;
  spotlightEnable: boolean;
  isbubbleOnLeft?: boolean;
  isbubbleOnRight?: boolean;
  isbubbleOnAbove?: boolean;
  isbubbleOnBelow?: boolean;
  advanceOn: 'nextButton' | 'ruleMatch'; // 条件通过后，等按钮或自动前进。
  rule?: StepRule; // 本步要检查的条件。说明步骤可以省略。
};

export const nextButtonColors = {
  enabled: 'rgb(88 161 255)',
  disabled: 'gray',
};
```

</details>

## 2. 在 step-progress.ts 判断本步条件

`passes` 读取当前结果。点击规则记住这一步点过什么，输入规则直接把当前值交给配置的正则，单选和复选只读取本组选项。`and` 遇到一条失败就返回 `false`，`or` 遇到一条成功就返回 `true`。

**按旧版覆盖方法。** 在 `step-progress.ts` 搜 `export function observeStepRule(`，从声明到这个函数自己的最后一个 `}` 整段替换。下面的代码只依赖已有的 `StepRule` 类型。它返回的 `read` 可以随时重读结果，回调 `report` 在本步发生相关操作时才通知 `index.ts`。

如果当前文件来自上一版公开示例，搜最外层的 `function inputsIn(`。上一版的连续规则代码从这里开始，到 `export function bindStepEvents(` 自己的结束花括号为止。选中这段，依次贴下面的验证函数和折叠区里的兼容函数。若原样使用公开文件，可直接复制第 4 节全文。

```ts
export function observeStepRule(
  rule: StepRule | undefined,
  getStepTarget: () => HTMLElement | null,
  signal: AbortSignal,
  report: (matched: boolean, userAction: boolean) => void,
): () => boolean {
  if (!rule) return () => true; // 纯说明步骤可以直接点「次へ」。

  const controls: StepRule[] = []; // 只装本步配置的控件条件。
  const clicked: StepRule[] = []; // 切步后重新开始记。
  // 监听需要知道有哪些控件。下面的 passes 仍按配置里的 AND／OR 分组判断。
  function collect(item: StepRule): void {
    if ('rules' in item) {
      for (const child of item.rules) collect(child);
    } else {
      controls.push(item);
    }
  }
  collect(rule);

  function targetOf(selector?: string): HTMLElement | null {
    if (selector === undefined) return getStepTarget();
    return document.querySelector<HTMLElement>(selector);
  }

  // 本步的 selector 可以指向一个输入框，也可以指向整组的容器。
  function optionsFor(target: HTMLElement | null, type: string, name?: string): HTMLInputElement[] {
    const options: HTMLInputElement[] = [];
    if (!target) return options;
    const inputs = target instanceof HTMLInputElement ? [target] : target.querySelectorAll('input');
    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i];
      if (input.type !== type) continue;
      if (name !== undefined && input.name !== name) continue;
      options.push(input);
    }
    return options;
  }

  // 只回答“本步现在通过了吗”。改按钮和切步由 index.ts 决定。
  function passes(item: StepRule): boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return false;
      for (const child of item.rules) {
        const matched = passes(child);
        if (item.type === 'and' && !matched) return false;
        if (item.type === 'or' && matched) return true;
      }
      return item.type === 'and';
    }
    if (item.type === 'click') return clicked.includes(item);
    const target = targetOf(item.target);
    if (item.type === 'input') {
      if (!(target instanceof HTMLInputElement)) return false;
      if (target.type === 'radio' || target.type === 'checkbox') return false;
      return target.value.search(item.pattern) !== -1; // 找到时返回字符位置，找不到返回 -1。
    }
    let hasOption = false;
    for (const option of optionsFor(target, item.type, item.name)) {
      if (option.value === '') continue; // 空 value 是占位项。
      hasOption = true;
      if (option.checked) return item.checked !== false;
    }
    // 有有效选项、而且都没勾，才满足显式的 checked: false。
    return hasOption && item.checked === false;
  }

  const read = () => passes(rule);
  let lastMatched = read();
  function notify(matched = read()): void {
    lastMatched = matched;
    report(matched, true);
  }

  window.addEventListener('input', event => {
    for (const item of controls) {
      if (item.type === 'input' && targetOf(item.target) === event.target) {
        notify();
        return;
      }
    }
  }, { signal });

  window.addEventListener('change', event => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement)) return;
    for (const item of controls) {
      if (item.type !== 'radio' && item.type !== 'checkbox') continue;
      if (field.type !== item.type) continue;
      if (item.name !== undefined && field.name !== item.name) continue;
      const options = optionsFor(targetOf(item.target), item.type, item.name);
      if (options.includes(field)) {
        notify();
        return;
      }
      // 同一表单的同名 radio 在容器外被选，也可能使本组选项取消。
      if (field.type !== 'radio' || !field.name) continue;
      for (const option of options) {
        if (option.name !== field.name || option.form !== field.form) continue;
        const matched = read();
        if (matched !== lastMatched) {
          notify(matched);
          return;
        }
        break;
      }
    }
  }, { signal });

  let pendingClick: Event | undefined;
  function finishClick(event: Event): void {
    if (event !== pendingClick || signal.aborted) return;
    pendingClick = undefined;
    notify();
  }
  window.addEventListener('click', event => {
    for (const item of controls) {
      if (item.type !== 'click') continue;
      const target = targetOf(item.target);
      if (!target || !event.composedPath().includes(target)) continue; // 点目标里的图标也算。
      if (!clicked.includes(item)) clicked.push(item);
      pendingClick = event;
    }
    // 页面可能先换掉目标或阻止冒泡。两种情况都只完成这次点击一次。
    if (pendingClick === event) window.setTimeout(() => finishClick(event), 0);
  }, { capture: true, signal });
  window.addEventListener('click', finishClick, { signal });
  return read;
}
```

<details>
<summary>使用过上一版 bindStepEvents 的项目，展开复制兼容函数</summary>

上一版的调用传入选择器字符串。这段把它接到同一个验证函数。一直用旧版 `observeStepRule` 的项目可直接看第 3 节。

```ts
export function bindStepEvents(
  rule: StepRule | undefined,
  stepSelector: string | undefined,
  signal: AbortSignal,
  onChange: (matched: boolean) => void,
): () => boolean {
  const getTarget = () => stepSelector ? document.querySelector<HTMLElement>(stepSelector) : null;
  return observeStepRule(rule, getTarget, signal, onChange);
}
```

</details>

## 3. 在 index.ts 接上现有按钮和切步逻辑

旧版的顺序是 `proceedToStep` 显示这一步，调用 `bindProgress(step)`，再由它调用 `observeStepRule(...)`。沿着下面的入口核对，已有相同实现的位置可以直接沿用。

### 进入步骤时，给同一个按钮设置初始状态

在文件顶部核对下面两个导入。已有同名导入时沿用现有的行，已有 `./tips` 导入时可以把 `nextButtonColors` 合入其中。

```ts
import { observeStepRule } from './step-progress';
import { nextButtonColors } from './tips';
```

在 `start` 里搜 `let ruleController` 和 `const setNextEnabled =`。下面是这段状态和方法的完整写法，放在能访问原有 `stepButton` 的位置。

```ts
let ruleController: AbortController | undefined;
let readCurrentRule = (): boolean => false;

const setNextEnabled = (enabled: boolean): void => {
  stepButton.disabled = !enabled;
  stepButton.style.backgroundColor = enabled ? nextButtonColors.enabled : nextButtonColors.disabled;
};
```

继续在同一个 `start` 内搜 `const bindProgress =`。下面是完整方法，旧版已经这样接线时可原样沿用。若 `bindProgress` 内仍然调用上一版的 `bindStepEvents`，可从 `const bindProgress =` 到它自己的 `};` 整段覆盖。方法里重新查目标，页面换掉输入框后能读到新的值。

```ts
const bindProgress = (step: Steps): void => {
  if (step.advanceOn === 'ruleMatch' && !step.rule) {
    throw new Error('第 ' + step.id + ' 步自动前进需要配置 rule');
  }

  ruleController = new AbortController();
  const getTarget = (): HTMLElement | null => {
    if (!step.selector) return null;
    return document.querySelector<HTMLElement>(step.selector);
  };

  readCurrentRule = observeStepRule(step.rule, getTarget, ruleController.signal, (matched, userAction) => {
    if (step.advanceOn === 'nextButton') {
      setNextEnabled(matched); // 第 5 步只更新「次へ」。删到只剩空白时，按钮再次禁用。
    } else if (userAction && matched) {
      proceedToStep(currentStep + 1); // 第 4 步点中目标后，从这里自动前进。
    }
  });

  // 刚进入手动步骤也读一次。比如第 5 步已有合格的文字，按钮一开始就能点。
  if (step.advanceOn === 'nextButton') setNextEnabled(readCurrentRule());
};
```

例如第 5 步输入「山」，回调收到的 `matched` 是 `true`。因为这一步配置了 `'nextButton'`，只执行 `setNextEnabled(true)`。第 4 步配置了 `'ruleMatch'`，本步点击达标时才执行 `proceedToStep(currentStep + 1)`。刚进入手动步骤时读一次，也能正确显示预填值对应的按钮状态。

### 气泡和居中弹窗里，手动步骤才显示「次へ」

在 `createBubble` 搜 `bubbleContent.append(`。原来的分支已经按 `advanceOn` 放按钮时沿用即可。需要更新时，只用下面这段替换放入标题、正文和按钮的旧 `if/else`。

```ts
bubbleContent.append(closeButton, title, message);
if (steps[currentStep].advanceOn === 'nextButton') bubbleContent.append(stepButton);
```

在 `createPopup` 搜 `popup.append(`，相同位置用下面这段。后面接原有的 `return popup`。

```ts
popup.append(closeButton, title, message);
if (steps[currentStep].advanceOn === 'nextButton') popup.append(stepButton);
```

### 点击按钮时重查，切换或关闭时结束本步监听

在 `start` 里搜 `stepButton.addEventListener('click'`。下面是完整监听，只注册一次。即使刚才按钮亮着，页面随后把文字改成了空白，点按钮时也会读到最新值。

```ts
stepButton.addEventListener('click', () => {
  if (ruleController?.signal.aborted || steps[currentStep].advanceOn !== 'nextButton') return;
  const matched = readCurrentRule(); // 真正点击时，再读一次当前值。
  setNextEnabled(matched);
  if (matched) proceedToStep(currentStep + 1);
});
```

在 `proceedToStep` 内找到越界检查之后的 `const step: Steps = steps[index];`。两行应如下。第一行让上一步的监听失效。

```ts
ruleController?.abort();
const step: Steps = steps[index];
```

继续往下，在同一个函数末尾搜 `updateBox(updatedMask, target);`。先显示当前步，再绑定当前步的规则。前进按数组里的下一个位置走，所以最后一项的业务编号即使是 99 也能正常进入。

```ts
updateBox(updatedMask, target);
bindProgress(step);
```

关闭时在 `cleanUp` 里搜 `box.remove();`，确认它前面已有下面的结束监听。每次切步绑定一次，滚动和缩放沿用原有的界面监听。

```ts
ruleController?.abort();
box.remove();
```

## 4. 公开示例的 step-progress.ts 全文

下面整块和仓库里的文件内容一致，配套的 `tips.ts` 在同一目录。整文件复制适用于这个公开示例。项目文件里另有自己的方法时，用第 2 节的完整规则代码覆盖对应部分。原 `index.ts` 中用到按钮与当前步的完整接法在第 3 节。[打开源文件](../examples/step-progress.ts) · [直接复制纯文本](https://raw.githubusercontent.com/duhema/typescript-learning-notes/codex/initial/examples/step-progress.ts)

<details>
<summary>展开并复制完整的 step-progress.ts</summary>

```ts
import {
  bubbleSettings,
  nextButtonColors,
  type LegacyStepRule,
  type StepRule,
} from './tips';

export type { StepRule } from './tips';

export function observeStepRule(
  rule: StepRule | undefined,
  getStepTarget: () => HTMLElement | null,
  signal: AbortSignal,
  report: (matched: boolean, userAction: boolean) => void,
): () => boolean {
  if (!rule) return () => true; // 纯说明步骤可以直接点「次へ」。

  const controls: StepRule[] = []; // 只装本步配置的控件条件。
  const clicked: StepRule[] = []; // 切步后重新开始记。
  // 监听需要知道有哪些控件。下面的 passes 仍按配置里的 AND／OR 分组判断。
  function collect(item: StepRule): void {
    if ('rules' in item) {
      for (const child of item.rules) collect(child);
    } else {
      controls.push(item);
    }
  }
  collect(rule);

  function targetOf(selector?: string): HTMLElement | null {
    if (selector === undefined) return getStepTarget();
    return document.querySelector<HTMLElement>(selector);
  }

  // 本步的 selector 可以指向一个输入框，也可以指向整组的容器。
  function optionsFor(target: HTMLElement | null, type: string, name?: string): HTMLInputElement[] {
    const options: HTMLInputElement[] = [];
    if (!target) return options;
    const inputs = target instanceof HTMLInputElement ? [target] : target.querySelectorAll('input');
    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i];
      if (input.type !== type) continue;
      if (name !== undefined && input.name !== name) continue;
      options.push(input);
    }
    return options;
  }

  // 只回答“本步现在通过了吗”。改按钮和切步由 index.ts 决定。
  function passes(item: StepRule): boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return false;
      for (const child of item.rules) {
        const matched = passes(child);
        if (item.type === 'and' && !matched) return false;
        if (item.type === 'or' && matched) return true;
      }
      return item.type === 'and';
    }
    if (item.type === 'click') return clicked.includes(item);
    const target = targetOf(item.target);
    if (item.type === 'input') {
      if (!(target instanceof HTMLInputElement)) return false;
      if (target.type === 'radio' || target.type === 'checkbox') return false;
      return target.value.search(item.pattern) !== -1; // 找到时返回字符位置，找不到返回 -1。
    }
    let hasOption = false;
    for (const option of optionsFor(target, item.type, item.name)) {
      if (option.value === '') continue; // 空 value 是占位项。
      hasOption = true;
      if (option.checked) return item.checked !== false;
    }
    // 有有效选项、而且都没勾，才满足显式的 checked: false。
    return hasOption && item.checked === false;
  }

  const read = () => passes(rule);
  let lastMatched = read();
  function notify(matched = read()): void {
    lastMatched = matched;
    report(matched, true);
  }

  window.addEventListener('input', event => {
    for (const item of controls) {
      if (item.type === 'input' && targetOf(item.target) === event.target) {
        notify();
        return;
      }
    }
  }, { signal });

  window.addEventListener('change', event => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement)) return;
    for (const item of controls) {
      if (item.type !== 'radio' && item.type !== 'checkbox') continue;
      if (field.type !== item.type) continue;
      if (item.name !== undefined && field.name !== item.name) continue;
      const options = optionsFor(targetOf(item.target), item.type, item.name);
      if (options.includes(field)) {
        notify();
        return;
      }
      // 同一表单的同名 radio 在容器外被选，也可能使本组选项取消。
      if (field.type !== 'radio' || !field.name) continue;
      for (const option of options) {
        if (option.name !== field.name || option.form !== field.form) continue;
        const matched = read();
        if (matched !== lastMatched) {
          notify(matched);
          return;
        }
        break;
      }
    }
  }, { signal });

  let pendingClick: Event | undefined;
  function finishClick(event: Event): void {
    if (event !== pendingClick || signal.aborted) return;
    pendingClick = undefined;
    notify();
  }
  window.addEventListener('click', event => {
    for (const item of controls) {
      if (item.type !== 'click') continue;
      const target = targetOf(item.target);
      if (!target || !event.composedPath().includes(target)) continue; // 点目标里的图标也算。
      if (!clicked.includes(item)) clicked.push(item);
      pendingClick = event;
    }
    // 页面可能先换掉目标或阻止冒泡。两种情况都只完成这次点击一次。
    if (pendingClick === event) window.setTimeout(() => finishClick(event), 0);
  }, { capture: true, signal });
  window.addEventListener('click', finishClick, { signal });
  return read;
}

// 之前使用选择器字符串的示例也共用上面的判断。
export function bindStepEvents(
  rule: StepRule | undefined,
  stepSelector: string | undefined,
  signal: AbortSignal,
  onChange: (matched: boolean) => void,
): () => boolean {
  const getTarget = () => stepSelector ? document.querySelector<HTMLElement>(stepSelector) : null;
  return observeStepRule(rule, getTarget, signal, onChange);
}

type BubbleParts = { bubble: HTMLDivElement; arrow: HTMLSpanElement };
type StepBubble = BubbleParts & { mask: SVGSVGElement };

function chooseSide(rect: DOMRect, size: DOMRect, width: number, height: number): string {
  const { tip, sideOrder } = bubbleSettings;
  if (size.width > width || size.height > height) return '';
  const space = {
    below: height - rect.bottom,
    left: rect.left,
    above: rect.top,
    right: width - rect.right,
  };
  let side = '';
  let largest = -1;
  for (const candidate of sideOrder) {
    const vertical = candidate === 'below' || candidate === 'above';
    const needed = (vertical ? size.height : size.width) + tip;
    // 严格大于才换边。相等时保留先遇到的方向，即下、左、上、右。
    if (space[candidate] >= needed && space[candidate] > largest) {
      side = candidate;
      largest = space[candidate];
    }
  }
  return side;
}

export function positionBubble(target: HTMLElement | null, { bubble, arrow }: BubbleParts): 'placed' | 'no-space' | void {
  if (bubble.style.position !== 'fixed') bubble.style.position = 'fixed';
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  // 目标和固定定位的气泡都用窗口坐标，滚动后直接重新读取。
  const rect = target?.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0 ||
      rect.right <= 0 || rect.bottom <= 0 || rect.left >= width || rect.top >= height) {
    bubble.style.visibility = 'hidden';
    return;
  }

  const size = bubble.getBoundingClientRect();
  const side = chooseSide(rect, size, width, height);
  if (!side) return 'no-space';

  const tip = bubbleSettings.tip;
  // 尖角对准目标在窗口内露出的部分。
  const centerX = (Math.max(0, rect.left) + Math.min(width, rect.right)) / 2;
  const centerY = (Math.max(0, rect.top) + Math.min(height, rect.bottom)) / 2;
  // 先居中并限制在窗口内。下面只改所选方向需要的那个坐标。
  let x = Math.max(0, Math.min(centerX - size.width / 2, width - size.width));
  let y = Math.max(0, Math.min(centerY - size.height / 2, height - size.height));
  let angle: number;
  if (side === 'below') {
    y = rect.bottom + tip;
    angle = 0;
  } else if (side === 'left') {
    x = rect.left - size.width - tip;
    angle = 90;
  } else if (side === 'above') {
    y = rect.top - size.height - tip;
    angle = 180;
  } else {
    x = rect.right + tip;
    angle = -90;
  }
  bubble.style.left = `${x}px`;
  bubble.style.top = `${y}px`;
  bubble.style.visibility = '';

  if (side === 'below' || side === 'above') {
    arrow.style.left = `${centerX - x}px`;
    arrow.style.top = side === 'below' ? '0' : '100%';
  } else {
    arrow.style.left = side === 'left' ? '100%' : '0';
    arrow.style.top = `${centerY - y}px`;
  }
  arrow.style.transformOrigin = '50% 100%';
  arrow.style.transform = `translate(-50%, -100%) rotate(${angle}deg)`;
  arrow.style.display = 'block';
  return 'placed';
}

export function resizeBubble(box: HTMLElement, target: HTMLElement | null, parts: StepBubble): void {
  const { bubble, mask } = parts;
  if (bubble.parentNode === box) {
    // 只有 resize 会调用这里，四边都放不下才清空遮罩。
    if (positionBubble(target, parts) === 'no-space') box.replaceChildren();
    return;
  }

  // 上次缩放已清空容器。先挂回原气泡量尺寸，能放下时再挂回原遮罩。
  box.append(bubble);
  if (positionBubble(target, parts) === 'placed') box.prepend(mask);
  else bubble.remove();
}

// 旧练习沿用原入口和相对 selector。
export function bindStepRule(
  rule: LegacyStepRule | undefined,
  scopeSelector: string | undefined,
  button: HTMLButtonElement,
  signal: AbortSignal,
): void {
  const clicked: LegacyStepRule[] = [];

  function find(scope: Element | null, selector?: string): Element | null {
    if (!scope || selector === undefined || scope.matches(selector)) return scope;
    return scope.querySelector(selector);
  }

  function matches(item: LegacyStepRule, scope: Element | null, path: EventTarget[]): boolean {
    if ('rules' in item) {
      let passed = item.type === 'and';
      for (const child of item.rules) {
        // 一次点击可能同时命中两条条件，所以每条都读一次。
        const result = matches(child, scope, path);
        if (item.type === 'and' && !result) passed = false;
        if (item.type === 'or' && result) passed = true;
      }
      return passed;
    }
    if (item.type === 'radio') {
      const name = CSS.escape(item.name);
      const input = find(scope, `input[type="radio"][name="${name}"]:checked`);
      return input instanceof HTMLInputElement && input.value !== '';
    }
    const target = find(scope, item.selector);
    if (item.type === 'click') {
      if (target && path.includes(target) && !clicked.includes(item)) clicked.push(item);
      return clicked.includes(item);
    }
    if (!(target instanceof HTMLInputElement)) return false;
    if (item.type === 'input') return target.value.search(item.pattern) >= 0;
    return (target.type === 'radio' || target.type === 'checkbox') && target.checked === item.checked;
  }

  function update(event?: Event): void {
    const click = event?.type === 'click';
    const path = click ? event.composedPath() : [];
    if (path.includes(button)) return;
    const scope = scopeSelector ? document.querySelector(scopeSelector) : null;
    const passed = !rule || matches(rule, scope, path);
    const field = event?.target;
    if (click && rule && 'rules' in rule && field instanceof HTMLInputElement &&
        (field.type === 'radio' || field.type === 'checkbox')) return;
    button.disabled = !passed;
    button.style.backgroundColor = passed ? nextButtonColors.enabled : nextButtonColors.disabled;
  }

  if (rule) {
    if (rule.type === 'click' || 'rules' in rule) document.addEventListener('click', update, { capture: true, signal });
    if (rule.type === 'input' || 'rules' in rule) document.addEventListener('input', update, { signal });
    if (rule.type === 'checked' || rule.type === 'radio' || 'rules' in rule) document.addEventListener('change', update, { signal });
  }
  update();
}
```

</details>
