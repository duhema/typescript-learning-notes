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

打开 `tips.ts` 所在的目录，新建 `step-progress.ts`。已有上一版教程文件时，选中它的全部内容，用下面整段替换并保存。这个文件只观察本步的目标和事件，对外提供随时可调用的检查函数。

```ts
export type StepRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; pattern: RegExp; target?: string }
  | { type: 'radio' | 'checkbox'; name?: string; checked?: boolean; target?: string }
  | { type: 'and' | 'or'; rules: StepRule[] };

export function observeStepRule(
  rule: StepRule | undefined,
  getStepTarget: () => HTMLElement | null,
  signal: AbortSignal,
  report: (matched: boolean, userAction: boolean) => void,
): () => boolean {
  if (!rule) return () => true;
  const formChecks: Array<(form: HTMLFormElement) => boolean> = [];

  function listen(type: string, handler: (event: Event) => void, capture = false): void {
    window.addEventListener(type, handler, { capture, signal });
  }

  function publish(matched: boolean, userAction: boolean): void {
    lastMatched = matched;
    report(matched, userAction);
  }

  // click 时页面也可能改 DOM，reset 时浏览器还没还原值。这两处要读事件处理后的状态。
  function afterEvent(userAction: boolean): void {
    requestAnimationFrame(() => {
      if (!signal.aborted) publish(read(), userAction);
    });
  }

  function watch(item: StepRule): () => boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return () => false;
      const checks = item.rules.map(watch);
      return item.type === 'and'
        ? () => checks.every(check => check())
        : () => checks.some(check => check());
    }

    const target = (): HTMLElement | null => item.target === undefined
      ? getStepTarget()
      : document.querySelector<HTMLElement>(item.target);

    if (item.type === 'click') {
      let clicked = false;
      listen('click', event => {
        const element = target();
        if (!element || !event.composedPath().includes(element)) return;
        clicked = true;
        afterEvent(true);
      }, true);
      return () => clicked;
    }

    if (item.type === 'input') {
      const textInput = (): HTMLInputElement | null => {
        const field = target();
        return field instanceof HTMLInputElement && field.type !== 'radio' && field.type !== 'checkbox'
          ? field : null;
      };
      formChecks.push(form => textInput()?.form === form);

      let composing: EventTarget | null = null;
      listen('compositionstart', event => {
        if (event.target !== textInput()) return;
        composing = event.target;
        publish(read(), false);
      });
      listen('compositionend', event => {
        if (event.target !== textInput()) return;
        composing = null;
        publish(read(), true);
      });
      listen('input', event => {
        if (event.target !== textInput()) return;
        if (event instanceof InputEvent && event.isComposing) composing = event.target;
        publish(read(), composing !== event.target);
      });
      return () => {
        const input = textInput();
        return input !== null && input !== composing && input.value.search(item.pattern) !== -1;
      };
    }

    const inputs = (): HTMLInputElement[] => {
      const scope = target();
      if (!scope) return [];
      const fields = scope instanceof HTMLInputElement
        ? [scope]
        : Array.from(scope.querySelectorAll('input'));
      return fields.filter(field => field.type === item.type
        && (item.name === undefined || field.name === item.name));
    };

    formChecks.push(form => inputs().some(input => input.form === form));

    listen('change', event => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement) || field.type !== item.type) return;
      const group = inputs();
      if (group.includes(field)) {
        publish(read(), true);
      } else if (field.type === 'radio' && field.name !== ''
        && group.some(input => input.form === field.form && input.name === field.name)) {
        // 同一表单中的另一颗 radio 也可能取消当前目标的选中状态。
        const matched = read();
        publish(matched, matched !== lastMatched);
      }
    });

    return () => {
      const options = inputs().filter(input => input.value !== '');
      return options.length > 0 && options.some(input => input.checked) === (item.checked ?? true);
    };
  }

  const read = watch(rule);
  let lastMatched = read();
  if (formChecks.length > 0) {
    listen('reset', event => {
      const form = event.target;
      if (form instanceof HTMLFormElement && formChecks.some(check => check(form))) {
        afterEvent(false);
      }
    }, true);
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

点击在捕获阶段记下命中的目标。即使页面随后更换了目标的 `active` 类，这次点击仍算数。下一帧读取最终状态后再通知引导。本步检查的控件属于被重置的表单时，等浏览器恢复默认值再复查。普通文本和选项分别在 `input`、`change` 事件里检查。

## 3. 在 `tips.ts` 统一配置所有现有步骤

### 3.1 定义一个 `Steps` 类型

截图原版的步骤类型在 `index.ts` 顶部。搜 `type Steps = {`，删除这段类型到配对的 `};`。保留 `const initialize =` 及以下内容。

回到 `tips.ts`，找到 `const tips = {`。在它上面放下面这段。若已照旧笔记改过，删除原来的规则类型导入、旧的 `StepRule`、`LegacyStep` 和原 `export type Steps` 声明，用这段替换。其他项目导入照常保留。

```ts
import type { StepRule } from './step-progress';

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
| 5 | 写 `rule: { type: 'input', pattern: /^(?=.*\S).{1,10}$/ },` | `'nextButton'` |
| 6、7、8 | 在各自原有的 `rule: { ... }` 内加入 `type: 'radio',`，把键 `radioSelector` 改名为 `name`，右侧原有字符串和 `checked: true` 原样保留 | `'nextButton'` |

现在搜 `stepButtonEnable` 和 `radioSelector`，`tips.ts` 中应各有零处。第 6、7、8 步各有一组 radio，每组使用自己的 `name`。最后一个对象的业务编号是 99，实际前进时仍按数组顺序走。

## 4. 在 `index.ts` 改按钮的显示位置

### 4.1 替换文件开头的导入

搜 `import tips`，将教程涉及的 `tips` 和 `step-progress` 导入改成下面两行，各出现一次。`initialize` 里原有的 `const steps: Steps[] = [];` 会用到这个类型。

```ts
import tips, { type Steps } from './tips';
import { observeStepRule } from './step-progress';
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
  stepButton.style.backgroundColor = enabled ? 'rgb(88 161 255)' : 'gray';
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

## 5. 在 `index.ts` 用当前步骤的规则决定如何推进

### 5.1 用 `bindProgress` 替换旧的 `buttonValidation`

搜 `const buttonValidation =`。从这个声明开始，到 `const proceedToStep =` **上一段函数结尾的 `};`** 为止，整体替换为下面的函数。若两个声明之间已有旧版 `bindProgress`，一起替换。保留 `const proceedToStep =` 本身。

```ts
const bindProgress = (step: Steps): void => {
  if (step.advanceOn === 'ruleMatch' && !step.rule) {
    throw new Error('第 ' + step.id + ' 步自动前进需要配置 rule');
  }
  ruleController = new AbortController();
  const getTarget = (): HTMLElement | null =>
    step.selector ? document.querySelector<HTMLElement>(step.selector) : null;

  readCurrentRule = observeStepRule(step.rule, getTarget, ruleController.signal, (matched, userAction) => {
    if (step.advanceOn === 'nextButton') {
      setNextEnabled(matched);
    } else if (userAction && matched) {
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

`observeStepRule` 返回一个函数。手动步骤一进入就调用它，比如已有合格的预填值，按钮会立即亮。自动步骤只在本步的操作让条件成立时前进。自动步骤漏写 `rule` 时，错误信息会指出该步骤的 `id`。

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
> function enter() { render(); }
> function resize() { render(); }
> enter();
> resize();
> resize();
> console.log(log);
> ```
>
> **要求**　只改 `enter`，让它在显示之后绑定一次。期望顺序是 `['显示', '绑定', '显示', '显示']`。

### 5.3 替换「次へ」原来的点击监听

在 `index.ts` 底部搜 `stepButton.addEventListener('click'`，从这一行选到该监听自己的 `});`，整体换成下面这段。紧随其后的 `closeButton.addEventListener` 保持原样。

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
> const canAdvance = () => value.length > 0;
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
