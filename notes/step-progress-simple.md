# Progress 简化版 · 这一步是否达标

以第 5 步为例。用户输入「山」，监听认出被编辑的正是本步文本框。检查函数读取当前的 `value`，用 `tips.ts` 里原有的 `/\S/` 匹配。结果为真，`bindProgress(step)` 点亮「次へ」。删到只剩空白，按钮熄灭。只有点「次へ」才进入第 6 步。

**上一版为什么有那么多 `for`？** 它先把本步条件收集到 `controls`，每次收到点击、输入或选项变化又去列表里找。检查单选和复选时，还先建一个选项数组再检查它。这一版省去了这两个中间数组。第 4 步的点击和第 5 步的输入都直接检查自己的目标，这两步执行时都用不到循环。

| 这版还需要遍历什么 | 原因 |
| --- | --- |
| `hasOption` 中的一组选项 | 容器里可能有多个控件。找到符合要求的那一个就返回。若目标本身就是一个输入框，直接检查它 |
| `passes` 中明确列出的 AND／OR 条件 | AND 遇到一条失败即可结束，OR 遇到一条成功即可结束 |
| `hit` 中明确列出的组合条件 | 同一次点击可能命中两条条件。例如一条指向按钮，另一条指向按钮里的图标，两条都要记下 |

## 1. 找到覆盖位置

在自己已有的 `step-progress.ts` 搜 `export function observeStepRule(`，选到这个函数自己的最后一个 `}`，整段换成第 2 节。它只用已有的 `StepRule` 类型。项目里其他方法可以留在原位置。

如果使用仓库的整个公开示例，可以直接复制独立的简化版文件，在自己项目里保存为同目录下的 `step-progress.ts`。它包含原有的公开导出、气泡和缩放方法，继续配合同目录的 `tips.ts`。[复制简化版 step-progress.ts 全文](../examples/step-progress-simple.ts) · [打开纯文本](https://raw.githubusercontent.com/duhema/typescript-learning-notes/codex/initial/examples/step-progress-simple.ts)

## 2. 验证方法全文

读代码时先看 `passes`，它回答“现在达标了吗”。再看 `hit`，它回答“这次操作属于本步吗”。单选和复选通过 `hasOption` 在自己的组里查找。监听只在命中本步后才通知 `index.ts`。

```ts
export function observeStepRule(
  rule: StepRule | undefined,
  getStepTarget: () => HTMLElement | null,
  signal: AbortSignal,
  report: (matched: boolean, userAction: boolean) => void,
): () => boolean {
  if (!rule) return () => true; // 没有条件的说明步骤可以直接点「次へ」。

  const clicked: StepRule[] = [];
  function targetOf(selector?: string): HTMLElement | null {
    if (selector === undefined) return getStepTarget();
    return document.querySelector<HTMLElement>(selector);
  }

  // 目标可能是一个 input，也可能是整组。找到第一个符合条件的选项就返回。
  function hasOption(target: HTMLElement, matches: (input: HTMLInputElement) => boolean): boolean {
    if (target instanceof HTMLInputElement) return matches(target);
    const inputs = target.querySelectorAll('input');
    for (let i = 0; i < inputs.length; i++) {
      if (matches(inputs[i])) return true;
    }
    return false;
  }

  // 读取结果只返回 true 或 false。按钮和切步仍由旧版 bindProgress 处理。
  function passes(item: StepRule): boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return false;
      for (const child of item.rules) {
        const ok = passes(child);
        if (item.type === 'and' && !ok) return false;
        if (item.type === 'or' && ok) return true;
      }
      return item.type === 'and';
    }
    if (item.type === 'click') return clicked.includes(item);
    const target = targetOf(item.target);
    if (!target) return false;
    if (item.type === 'input') {
      if (!(target instanceof HTMLInputElement)) return false;
      if (target.type === 'radio' || target.type === 'checkbox') return false;
      return target.value.search(item.pattern) !== -1; // 正则找到了匹配的字符。
    }
    const valid = (input: HTMLInputElement): boolean => {
      if (input.type !== item.type || input.value === '') return false; // 跳过空值占位项。
      return item.name === undefined || input.name === item.name;
    };
    const checked = hasOption(target, input => valid(input) && input.checked);
    if (item.checked !== false) return checked;
    return !checked && hasOption(target, valid); // 明确要求取消勾选时使用。
  }

  const read = () => passes(rule);
  let lastResult = read();
  function notify(): void {
    lastResult = read();
    report(lastResult, true);
  }

  // 单条规则直接认自己的目标。只有组合步骤需要检查列出的子条件。
  function hit(item: StepRule, event: Event): boolean {
    if ('rules' in item) {
      let found = false;
      for (const child of item.rules) {
        if (hit(child, event)) found = true; // 一次点击可能同时命中两条。
      }
      return found;
    }
    const target = targetOf(item.target);
    if (!target) return false;
    if (event.type === 'click') {
      if (item.type !== 'click' || !event.composedPath().includes(target)) return false;
      if (!clicked.includes(item)) clicked.push(item);
      return true;
    }
    if (event.type === 'input') return item.type === 'input' && event.target === target;
    const field = event.target;
    if (item.type !== 'radio' && item.type !== 'checkbox') return false;
    if (!(field instanceof HTMLInputElement) || field.type !== item.type) return false;
    if (item.name !== undefined && field.name !== item.name) return false;
    if (target.contains(field)) return true;
    // 容器外的同组 radio 也会取消这里原本的勾选。
    if (field.type !== 'radio' || !field.name) return false;
    const sameGroup = hasOption(target, input =>
      input.type === 'radio' && input.name === field.name && input.form === field.form);
    return sameGroup && read() !== lastResult;
  }

  const onEdit = (event: Event): void => {
    if (hit(rule, event)) notify();
  };
  const combined = 'rules' in rule;
  if (rule.type === 'input' || combined) window.addEventListener('input', onEdit, { signal });
  if (rule.type === 'radio' || rule.type === 'checkbox' || combined) {
    window.addEventListener('change', onEdit, { signal });
  }
  if (rule.type === 'click' || combined) {
    let pending: Event | undefined;
    const finish = (event: Event): void => {
      if (pending !== event || signal.aborted) return;
      pending = undefined;
      notify();
    };
    window.addEventListener('click', event => {
      if (!hit(rule, event)) return;
      pending = event; // 先记住命中的控件，页面自己的点击处理可以换掉它。
      window.setTimeout(() => finish(event), 0); // 页面拦住冒泡时也能完成本次点击。
    }, { capture: true, signal });
    window.addEventListener('click', finish, { signal });
  }
  return read;
}
```

## 3. 对照 tips.ts 和 index.ts

在 `tips.ts` 搜 `id: 4,` 和 `id: 5,`。下面两块各自是对应步骤对象里的字段。已有相同配置就可以沿用，每步原有的 `selector` 逐字保留。

```ts
rule: { type: 'click' },
advanceOn: 'ruleMatch', // 第 4 步：页面处理目标点击后自动进第 5 步。
```

```ts
rule: { type: 'input', pattern: /\S/ },
advanceOn: 'nextButton', // 第 5 步：通过后启用按钮，等用户自己点。
```

在 `index.ts` 搜 `const bindProgress =`。旧接法仍然是 `proceedToStep → bindProgress(step) → observeStepRule(...)`。监听报告结果，`bindProgress` 根据 `advanceOn` 决定启用按钮或自动切步。手动点「次へ」时，原监听用 `readCurrentRule()` 再读一次当前值。进入下一步或关闭时，原来的 `ruleController?.abort()` 结束这一组监听。

颜色、字体和印刷方式仍是各自独立的单选步骤。有组名时看本步原有的 `name`，勾着的空 `value` 是占位项。复选框勾一个或两个都能通过，全部取消就禁用。只有步骤自己写了 `rules`，才组合里面列出的条件。[打开原来的完整配置和按钮接线笔记](phase-2-rules.md)

## 4. 整文件复制

<details>
<summary>展开简化版 step-progress.ts 全文</summary>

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
  if (!rule) return () => true; // 没有条件的说明步骤可以直接点「次へ」。

  const clicked: StepRule[] = [];
  function targetOf(selector?: string): HTMLElement | null {
    if (selector === undefined) return getStepTarget();
    return document.querySelector<HTMLElement>(selector);
  }

  // 目标可能是一个 input，也可能是整组。找到第一个符合条件的选项就返回。
  function hasOption(target: HTMLElement, matches: (input: HTMLInputElement) => boolean): boolean {
    if (target instanceof HTMLInputElement) return matches(target);
    const inputs = target.querySelectorAll('input');
    for (let i = 0; i < inputs.length; i++) {
      if (matches(inputs[i])) return true;
    }
    return false;
  }

  // 读取结果只返回 true 或 false。按钮和切步仍由旧版 bindProgress 处理。
  function passes(item: StepRule): boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return false;
      for (const child of item.rules) {
        const ok = passes(child);
        if (item.type === 'and' && !ok) return false;
        if (item.type === 'or' && ok) return true;
      }
      return item.type === 'and';
    }
    if (item.type === 'click') return clicked.includes(item);
    const target = targetOf(item.target);
    if (!target) return false;
    if (item.type === 'input') {
      if (!(target instanceof HTMLInputElement)) return false;
      if (target.type === 'radio' || target.type === 'checkbox') return false;
      return target.value.search(item.pattern) !== -1; // 正则找到了匹配的字符。
    }
    const valid = (input: HTMLInputElement): boolean => {
      if (input.type !== item.type || input.value === '') return false; // 跳过空值占位项。
      return item.name === undefined || input.name === item.name;
    };
    const checked = hasOption(target, input => valid(input) && input.checked);
    if (item.checked !== false) return checked;
    return !checked && hasOption(target, valid); // 明确要求取消勾选时使用。
  }

  const read = () => passes(rule);
  let lastResult = read();
  function notify(): void {
    lastResult = read();
    report(lastResult, true);
  }

  // 单条规则直接认自己的目标。只有组合步骤需要检查列出的子条件。
  function hit(item: StepRule, event: Event): boolean {
    if ('rules' in item) {
      let found = false;
      for (const child of item.rules) {
        if (hit(child, event)) found = true; // 一次点击可能同时命中两条。
      }
      return found;
    }
    const target = targetOf(item.target);
    if (!target) return false;
    if (event.type === 'click') {
      if (item.type !== 'click' || !event.composedPath().includes(target)) return false;
      if (!clicked.includes(item)) clicked.push(item);
      return true;
    }
    if (event.type === 'input') return item.type === 'input' && event.target === target;
    const field = event.target;
    if (item.type !== 'radio' && item.type !== 'checkbox') return false;
    if (!(field instanceof HTMLInputElement) || field.type !== item.type) return false;
    if (item.name !== undefined && field.name !== item.name) return false;
    if (target.contains(field)) return true;
    // 容器外的同组 radio 也会取消这里原本的勾选。
    if (field.type !== 'radio' || !field.name) return false;
    const sameGroup = hasOption(target, input =>
      input.type === 'radio' && input.name === field.name && input.form === field.form);
    return sameGroup && read() !== lastResult;
  }

  const onEdit = (event: Event): void => {
    if (hit(rule, event)) notify();
  };
  const combined = 'rules' in rule;
  if (rule.type === 'input' || combined) window.addEventListener('input', onEdit, { signal });
  if (rule.type === 'radio' || rule.type === 'checkbox' || combined) {
    window.addEventListener('change', onEdit, { signal });
  }
  if (rule.type === 'click' || combined) {
    let pending: Event | undefined;
    const finish = (event: Event): void => {
      if (pending !== event || signal.aborted) return;
      pending = undefined;
      notify();
    };
    window.addEventListener('click', event => {
      if (!hit(rule, event)) return;
      pending = event; // 先记住命中的控件，页面自己的点击处理可以换掉它。
      window.setTimeout(() => finish(event), 0); // 页面拦住冒泡时也能完成本次点击。
    }, { capture: true, signal });
    window.addEventListener('click', finish, { signal });
  }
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
