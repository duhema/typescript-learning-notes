# 任务 1 · 第 4 步点击目标，自动进入第 5 步

第 4 步隐藏「次へ」。点目标或它里面的图标，页面先执行自己的点击操作，引导再进入第 5 步。第 5 步显示「次へ」，等输入合格后由用户点按钮继续。两步各自读取自己的配置。

准备好项目里原有的 `tips.ts` 和 `index.ts`。本篇会在它们旁边新增一份 `step-progress.ts`。每段代码下面的练习都可跳过。JavaScript 练习在空白标签页的控制台运行，一次一题，TypeScript 练习在项目外的独立草稿里做。

## 1. 在 `tips.ts` 写出第 4 步的两项配置

搜 `id: 4,`，找到该对象的 `rule` 和 `stepButtonEnable` 两项。删掉这两项，在同一对象内贴下面两行。已经有 `advanceOn` 时直接核对或替换，最终每个字段只出现一次。`selector` 那一行保留原文。

```ts
rule: { type: 'click' },
advanceOn: 'ruleMatch',
```

> **练习 1 · 目标相同，改成点按钮前进**
>
> ```js
> const step = { rule: { type: 'click' }, advanceOn: 'ruleMatch' };
> console.log(step.rule.type, step.advanceOn);
> ```
>
> **要求**　只改这份练习配置，使输出变成 `click nextButton`。真实项目第 4 步保留正文的自动推进模式。

`rule` 回答“什么操作算达标”，`advanceOn` 回答“达标以后怎么走”。只把 `ruleMatch` 改成 `nextButton`，同一次目标点击就只会点亮「次へ」。

## 2. 在 `tips.ts` 旁新建 `step-progress.ts`

在 `tips.ts` 旁打开或新建 `step-progress.ts`。把下面的导入合并到文件顶部，函数放在模块顶层。已有旧版时，只替换旧的规则类型声明和同名函数，保留项目里的其他方法。`ChoiceRule`、`ControlRule` 和 `StepRule` 的定义见第 3.1 节。

```ts
import type { ChoiceRule, ControlRule, StepRule } from './tips';
export type { StepRule } from './tips';

export function bindStepEvents(
  rule: StepRule | undefined,
  stepSelector: string | undefined,
  signal: AbortSignal,
  onChange: (matched: boolean) => void,
): () => boolean {
  if (!rule) return () => true;

  function targetOf(item: ControlRule): Element | null {
    const selector = item.target ?? stepSelector;
    return selector ? document.querySelector(selector) : null;
  }

  function optionsOf(item: ChoiceRule): HTMLInputElement[] {
    const target = targetOf(item);
    if (!target) return [];
    const fields = target instanceof HTMLInputElement
      ? [target]
      : Array.from(target.querySelectorAll('input'));
    return fields.filter(field =>
      field.type === item.type && (item.name === undefined || field.name === item.name)
    );
  }

  const clicked = new Set<ControlRule>();
  function matches(item: StepRule): boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return false;
      return item.type === 'and' ? item.rules.every(matches) : item.rules.some(matches);
    }
    if (item.type === 'click') return clicked.has(item);
    if (item.type === 'input') {
      const input = targetOf(item);
      if (!(input instanceof HTMLInputElement) || input.type === 'radio' || input.type === 'checkbox') return false;
      return input.value.search(item.pattern) !== -1;
    }
    const options = optionsOf(item).filter(field => field.value !== '');
    return options.length > 0 && options.some(field => field.checked) === (item.checked ?? true);
  }

  const read = () => matches(rule);
  const controls: ControlRule[] = [];
  function collect(item: StepRule): void {
    if ('rules' in item) item.rules.forEach(collect);
    else controls.push(item);
  }
  collect(rule);

  let lastResult = read();
  function check(): void {
    lastResult = read();
    onChange(lastResult);
  }

  const textRules = controls.filter(item => item.type === 'input');
  if (textRules.length) {
    window.addEventListener('input', event => {
      if (textRules.some(item => targetOf(item) === event.target)) check();
    }, { signal });
  }

  const clickRules = controls.filter(item => item.type === 'click');
  if (clickRules.length) {
    // 先记下点中的目标。页面处理点击后，事件冒泡到 window 时再推进。
    const targetClicks = new WeakSet<Event>();
    window.addEventListener('click', event => {
      const path = event.composedPath();
      for (const item of clickRules) {
        const target = targetOf(item);
        if (target && path.includes(target)) {
          clicked.add(item);
          targetClicks.add(event);
        }
      }
    }, { capture: true, signal });
    window.addEventListener('click', event => {
      if (targetClicks.delete(event)) check();
    }, { signal });
  }

  const choices = controls.filter((item): item is ChoiceRule =>
    item.type === 'radio' || item.type === 'checkbox'
  );
  if (choices.length) {
    window.addEventListener('change', event => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement)) return;
      const groups = choices.map(optionsOf);
      if (groups.some(group => group.includes(field))) {
        check();
        return;
      }
      // 目标以外的同组 radio 也能取消目标的选中状态。
      if (field.type !== 'radio' || field.name === '') return;
      const sameGroup = groups.some(group =>
        group.some(option => option.type === 'radio' && option.name === field.name && option.form === field.form)
      );
      if (sameGroup && read() !== lastResult) check();
    }, { signal });
  }
  return read;
}
```

> **练习 2 · 点击图标也要算点击目标**
>
> ```js
> const target = document.createElement('button');
> const icon = document.createElement('span');
> target.append(icon);
> target.addEventListener('click', event => {
>   console.log(event.target === target);
> });
> icon.click();
> ```
>
> **要求**　先运行，结果为 `false`。只替换 `console.log` 里的判断，用事件传播路径确认按钮在路径中。再点图标应输出 `true`。这两个元素无需加入页面。

点击图标时，`event.composedPath()` 也包含外层按钮。捕获阶段记下点中了哪条规则，即使页面的点击处理随后更换了 `active` 类，这次点击也算数。事件冒泡到 `window` 时，第 4 步就可以前进。

## 3. 在 `tips.ts` 统一配置所有现有步骤

### 3.1 定义一个 `Steps` 类型

截图原版的步骤类型在 `index.ts` 顶部。搜 `type Steps = {`，删除这段类型到配对的 `};`。保留 `const initialize =` 及以下内容。

回到 `tips.ts`，找到 `const tips = {`。在它上面放下面这段。若已照旧笔记改过，将旧规则类型导入、同名类型和配置替换成下面这一份。已经放在 `step-progress.ts` 里的规则类型也迁到这里。其他项目导入照常保留。

```ts
export type ChoiceRule = { type: 'radio' | 'checkbox'; name?: string; checked?: boolean; target?: string };
export type ControlRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; pattern: RegExp; target?: string }
  | ChoiceRule;

export type StepRule = ControlRule | { type: 'and' | 'or'; rules: StepRule[] };

export type Steps = {
  id: number;
  title: string;
  message: string;
  selector?: string;
  maskEnable: boolean;
  spotlightEnable: boolean;
  isbubbleOnLeft?: boolean;
  isbubbleOnRight?: boolean;
  isbubbleOnAbove?: boolean;
  isbubbleOnBelow?: boolean;
  advanceOn: 'nextButton' | 'ruleMatch';
  rule?: StepRule;
};

export const nextButtonColors = {
  enabled: 'rgb(88 161 255)',
  disabled: 'gray',
};
```

> **练习 3 · 区分类型和实际要调用的函数**
>
> ```ts
> // 在独立草稿的 model.ts 中
> export type Mode = 'nextButton' | 'ruleMatch';
>
> // 在同一草稿目录的 view.ts 中
> import type { Mode } from './model';
> const mode: Mode = 'nextButton';
> ```
>
> **要求**　把最后一行的 `'nextButton'` 改成 `'next'`，应出现类型错误。再改成 `'ruleMatch'`，错误应消失。

### 3.2 给 `steps` 数组加类型检查

在 `tips.ts` 搜 `id: 99,`。向下找到最后一个步骤的 `},`，再下一行的 `],` 结束整个 `steps` 数组。只把这个 `],` 换成下面一行。已经相同就继续。保存后，编辑器会标出还需要迁移的步骤。

```ts
] satisfies Steps[],
```

> **练习 4 · 找出模式拼写错误**
>
> ```ts
> type Setting = { advanceOn: 'nextButton' | 'ruleMatch' };
> const steps = [
>   { advanceOn: 'nextbutton' },
> ] satisfies Setting[];
> ```
>
> **要求**　在草稿里只改一个字母的大小写，让数组通过类型检查。拼写正确后，第一项就能用 `'nextButton'` 匹配。

### 3.3 从 `id: 1` 到 `id: 99` 逐项修改

每次搜表里的 `id`，只在这一项里改推进字段。原来写着 `stepButtonEnable: true,` 的地方用表里的 `advanceOn` 替换。若已有 `advanceOn` 则直接改它。表里的“省略”表示对象里没有 `rule` 这一项。标题、原有 `selector`、遮罩和气泡方向均沿用各项原值。

| `id` | 这一项的 `rule` 怎么改 | `advanceOn` 的值 |
| --- | --- | --- |
| 1、2、99 | 省略 | `'nextButton'` |
| 3、9 | 把原来字符串形式的点击规则换成 `rule: { type: 'click' },` | `'nextButton'` |
| 4 | 用第 1 节的点击规则 | `'ruleMatch'` |
| 5 | 写 `rule: { type: 'input', pattern: /\S/ },` | `'nextButton'` |
| 6、7、8 | 在各自原有的 `rule: { ... }` 内加入 `type: 'radio',`，把键 `radioSelector` 改名为 `name`，右侧原有字符串和 `checked: true` 原样保留 | `'nextButton'` |

现在搜 `stepButtonEnable` 和 `radioSelector`，`tips.ts` 中应各有零处。第 6、7、8 步各有一组 radio，每组使用自己的 `name`。最后一个对象的业务编号是 99，实际前进时仍按数组顺序走。

## 4. 在 `step-progress.ts` 改按钮的显示位置

### 4.1 替换文件开头的导入

按目录中的[文件分工](../phase-2-rules.md#文件分工)整体移动原项目的 `initialize` 和 `start`。在 `step-progress.ts` 顶部，将第 2 节的类型导入合并成下面这一行。`initialize` 读取原步骤，`start` 里的方法直接调用本文件的 `bindStepEvents`。

```ts
import tips, { nextButtonColors, type ChoiceRule, type ControlRule, type StepRule, type Steps } from './tips';
```

已接入气泡篇时，在上面的 `./tips` 导入中保留 `bubbleSettings`。然后在原项目的 `index.ts` 入口导入 `initialize`，沿用原来的启动时机和调用参数。

```ts
import { initialize } from './step-progress';
```

> **练习 5 · 找到必须在运行时导入的名字**
>
> ```ts
> // 独立草稿的 check.ts
> export type Check = () => boolean;
> export const read = (): boolean => true;
>
> // 同一草稿目录的 main.ts
> import type { Check, read } from './check';
> const check: Check = read;
> ```
>
> **要求**　只改 `main.ts` 的 `import` 那一行，让 `read` 可作为函数调用，同时让 `Check` 继续作为类型导入。草稿通过类型检查后，调用 `check()` 应返回 `true`。

### 4.2 在 `start` 里保存当前步骤的检查函数

搜 `const start = (steps: Steps[]): void => {`。在它里面，找到 `let ruleController: AbortController | undefined;`。用下面整段替换这一行。若用过上一版，删除这里旧的 `showsNext`、`readCurrentRule` 和 `setNextEnabled`，再贴本段一次。下一个原有函数是 `createForOverlay`。

```ts
let ruleController: AbortController | undefined;
let readCurrentRule = (): boolean => false;

const setNextEnabled = (enabled: boolean): void => {
  stepButton.disabled = !enabled;
  stepButton.style.backgroundColor = enabled ? nextButtonColors.enabled : nextButtonColors.disabled;
};
```

> **练习 6 · 让按钮的 disabled 和颜色始终一致**
>
> ```js
> const button = document.createElement('button');
> function showResult(matched) {
>   button.disabled = matched;
>   button.style.backgroundColor = matched ? 'blue' : 'gray';
>   return [button.disabled, button.style.backgroundColor];
> }
> console.log(showResult(false), showResult(true));
> ```
>
> **要求**　只修正给 `disabled` 赋值的那一行。两次结果应为 `[true, 'gray']` 和 `[false, 'blue']`。

### 4.3 改 `createBubble` 里已经存在的 `if`

搜 `bubbleContent.append(closeButton, title, message, stepButton);`。从它上一行的 `if` 起，到这个 `else` 的配对 `}` 止，用下面代码替换这一小段。其后仍是原来的 `bubble.append(bubbleContent, arrow);`。

```ts
if (steps[currentStep].advanceOn === 'nextButton') {
  bubbleContent.append(closeButton, title, message, stepButton);
} else {
  bubbleContent.append(closeButton, title, message);
}
```

> **练习 7 · 没有下一步按钮时，气泡仍要显示标题**
>
> ```js
> const content = document.createElement('div');
> const title = document.createElement('p');
> const next = document.createElement('button');
> const show = false;
> if (show) content.append(title, next);
> console.log(content.contains(title), content.contains(next));
> ```
>
> **要求**　在 `if` 后补一个 `else`，使 `show` 为 `false` 时输出 `true false`，改为 `true` 时输出 `true true`。元素只创建在内存里。

### 4.4 改 `createPopup` 里已经存在的 `if`

搜 `popup.append(closeButton, title, message, stepButton);`。同样选中包住这行的整个 `if/else`，用下面这段替换。其后是原来的 `return popup;`。这两处决定气泡或居中弹窗要放入哪些元素。

```ts
if (steps[currentStep].advanceOn === 'nextButton') {
  popup.append(closeButton, title, message, stepButton);
} else {
  popup.append(closeButton, title, message);
}
```

> **练习 8 · 确认按钮进了实际返回的容器**
>
> ```js
> const popup = document.createElement('div');
> const other = document.createElement('div');
> const next = document.createElement('button');
> other.append(next);
> console.log(popup.contains(next), other.contains(next));
> ```
>
> **要求**　只改 `append` 左边的接收者，让输出从 `false true` 变成 `true false`。

## 5. 在 `step-progress.ts` 用当前步骤的规则决定如何推进

### 5.1 用 `bindProgress` 替换旧的 `buttonValidation`

在 `step-progress.ts` 的 `start` 里搜 `const bindProgress =`。如果项目还在用原版，就搜 `const buttonValidation =`。从找到的声明起，到 `const proceedToStep =` 前为止，换成下面这段，只保留一份 `bindProgress`。

```ts
const bindProgress = (step: Steps): void => {
  if (step.advanceOn === 'ruleMatch' && !step.rule) {
    throw new Error('第 ' + step.id + ' 步自动前进需要配置 rule');
  }
  ruleController = new AbortController();
  readCurrentRule = bindStepEvents(step.rule, step.selector, ruleController.signal, matched => {
    if (step.advanceOn === 'nextButton') {
      setNextEnabled(matched);
    } else if (matched) {
      proceedToStep(currentStep + 1);
    }
  });
  if (step.advanceOn === 'nextButton') setNextEnabled(readCurrentRule());
};
```

> **练习 9 · 一次操作只通知当前步**
>
> ```js
> const control = new EventTarget();
> const previous = new AbortController();
> const seen = [];
> control.addEventListener('change', () => seen.push(4), { signal: previous.signal });
> // 在这里结束上一步的监听
> control.addEventListener('change', () => seen.push(5));
> control.dispatchEvent(new Event('change'));
> console.log(seen);
> ```
>
> **要求**　在注释处加入 `previous.abort()`。触发一次事件后，数组应只有 `[5]`。

有「次へ」的步骤先读一次当前值，所以预填文字也按同一个正则判断。随后，`bindStepEvents` 把本步的判断结果传给 `bindProgress`。第 4 步点中目标就前进，第 5 步按结果启用或禁用按钮。

### 5.2 只在进入步骤时绑定一次

在 `const proceedToStep =` 内搜 `const step: Steps = steps[index];`。把 `ruleController?.abort();` 单独放在它的上一行，位于越界检查结束的 `}` 之后。若旧版已把这句放在 `proceedToStep` 的第一行，将它移到这个位置。这样会先结束上一步的监听，再替换界面。

继续在本函数内找到 `currentStep = index;`，删除原来的 `buttonValidation(step, target);`。若已有 `bindProgress(step, target);` 或 `bindProgress(step);`，先移除该次调用。然后在**本函数末尾**搜 `updateBox(updatedMask, target);`，把结尾改成下面三行。`handleResize` 里也有一行 `updateBox`，那一处只重画界面。

向上搜 `const cleanUp =`。在 `box.remove();` 上面应已有 `ruleController?.abort();`。缺少时在 `box.remove();` 前补上这一行。关闭和完成引导都会走这段清理。

```ts
  updateBox(updatedMask, target);
  bindProgress(step);
};
```

> **练习 10 · 切步要绑定，重画两次也只绑定一次**
>
> ```js
> const log = [];
> const render = () => log.push('显示');
> const bind = () => log.push('绑定');
> render();
> bind();
> function resize() { render(); bind(); }
> resize();
> resize();
> console.log(log);
> ```
>
> **要求**　删去 `resize` 中重复绑定的那次调用。期望顺序是 `['显示', '绑定', '显示', '显示']`。

### 5.3 替换「次へ」原来的点击监听

在 `step-progress.ts` 的 `start` 里搜 `stepButton.addEventListener('click'`，从这一行选到该监听自己的 `});`，整体换成下面这段。紧随其后的 `closeButton.addEventListener` 保持原样。

```ts
stepButton.addEventListener('click', () => {
  if (ruleController?.signal.aborted || steps[currentStep].advanceOn !== 'nextButton') return;
  const matched = readCurrentRule();
  setNextEnabled(matched);
  if (matched) proceedToStep(currentStep + 1);
});
```

> **练习 11 · 按下按钮时，按最新结果决定是否前进**
>
> ```js
> let value = '山田';
> let step = 5;
> const canAdvance = () => /\S/.test(value);
> const wasValid = canAdvance();
> value = '';
> if (wasValid) step++;
> console.log(step);
> ```
>
> **要求**　只改 `if` 的判断，让清空后输出 `5`。再在独立草稿里把清空那行改成 `value = '山田'`，应输出 `6`。

## 6. 从头验收

1. 保存并按项目原来的命令编译。第 1、2 步直接按「次へ」。第 3 步先点本步原有目标，再按「次へ」。
2. 第 4 步应显示说明和关闭按钮。点无关位置仍停在第 4 步。点目标里的图标一次，观察页面本身的操作执行，然后引导进入第 5 步一次。
3. 第 5 步输入空格，按钮应禁用。输入 `山田`，按钮应亮但仍停在第 5 步。删光后应重新禁用。再次输入并点击「次へ」，才进入第 6 步。
4. 第 6 步默认的空值项即使已勾选，按钮也应禁用。选真实颜色并按「次へ」，第 7 步按字体自己的选择判断。用同样方法走完印刷方式和预览，在最后一步按「終了」关闭。
5. 只在测试副本里把第 4 步的 `advanceOn` 改为 `'nextButton'`。点击目标后按钮亮，调整窗口大小后仍在第 4 步，按「次へ」才走。验完改回 `'ruleMatch'`。
