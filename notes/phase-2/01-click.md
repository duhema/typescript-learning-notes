# 任务 1 · 第 4 步点击指定元素，自动进入第 5 步

完成后，第 4 步气泡里没有「次へ」。点其他地方停在第 4 步，点本步指定元素或它里面的图标，先执行页面原来的点击操作，再进入第 5 步。

准备好截图里的 `tips.ts` 和 `index.ts`。按每节标出的文件和位置修改。每道「练习」都可跳过。做 JavaScript 练习时，打开空白标签页的控制台，每次只运行一道题，换题前刷新空白页。TypeScript 练习放在项目目录之外的草稿里，每题单独做。正文不读取练习的任何内容。

## 1. 确定第 4 步达标后怎么走

| 在哪一项配置 | 填什么 | 在第 4 步的效果 |
| --- | --- | --- |
| `rule` | `{ type: 'click' }` | 记住用户是否点过本步目标 |
| `advanceOn` | `'ruleMatch'` | 本步目标触发点击、条件成立后，自动前进 |
| `advanceOn` 的另一种取值 | `'nextButton'` | 显示「次へ」。达标后按钮启用，按下才前进 |

条件判断只报告真假。显示按钮还是自动前进，由当前步骤自己的配置决定。不同步骤各自判断，只有某一步明确要求几个条件同时成立或任选其一时，才在那一步配置 `and` 或 `or`。

> **练习 1 · 同一个达标结果可以有两种走法**
>
> ```js
> const matched = true;
> const advanceOn = 'nextButton';
> const autoAdvance = matched && advanceOn === 'ruleMatch';
> console.log(autoAdvance);
> ```
>
> **要求**　先预测输出，再只把模式改成 `'ruleMatch'`。两次结果应依次是 `false`、`true`，条件本身始终为真。

## 2. 在 `tips.ts` 同目录新增 `step-progress.ts`

1. 在你做第 4 步的项目里找到 `tips.ts`。在同一个文件夹新建 `step-progress.ts`。
2. 复制下面整个代码块，粘贴进新文件并保存。第一行是 `export type StepRule =`，最后一行是 `}`。这份代码就在本篇笔记里。
3. 如果之前已经建过这个文件，先对照已有内容。内容相同时直接做第 3 节。自己改过的文件可以逐段对照，保留自己的改动。

第 4 步会用到其中的 `case 'click'`。这份文件也包含第 5 步要用的输入判断。

```ts
export type StepRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; target?: string; pattern: RegExp }
  | { type: 'and' | 'or'; rules: readonly [StepRule, StepRule, ...StepRule[]] };

export type StepProgress =
  | { advanceOn: 'nextButton'; rule?: StepRule }
  | { advanceOn: 'ruleMatch'; rule: StepRule };

type UpdateReason = 'enter' | 'refresh' | 'action';

export function observeStepRule(
  rule: StepRule | undefined,
  getStepTarget: () => HTMLElement | null,
  signal: AbortSignal,
  report: (matched: boolean, reason: UpdateReason) => void,
): () => boolean {
  let timer: number | undefined;
  let actionPending = false;

  function listen(type: string, handler: (event: Event) => void): void {
    document.addEventListener(type, handler, { capture: true, signal });
  }

  // 先报告当前状态。等页面处理完本轮事件，再复查并报告这次操作的结果。
  function refresh(action: boolean): void {
    report(read(), 'refresh');
    actionPending ||= action;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (signal.aborted) return;
      const reason = actionPending ? 'action' : 'refresh';
      actionPending = false;
      report(read(), reason);
    }, 0);
  }

  function compile(item: StepRule): () => boolean {
    if ('rules' in item) {
      const children = item.rules.map(compile);
      return item.type === 'and'
        ? () => children.every(test => test())
        : () => children.some(test => test());
    }
    const control = (): HTMLElement | null => item.target === undefined
      ? getStepTarget()
      : document.querySelector<HTMLElement>(item.target);

    switch (item.type) {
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
      case 'input': {
        let composing: EventTarget | null = null;
        listen('input', event => {
          const input = control();
          if (!(input instanceof HTMLInputElement) || event.target !== input) return;
          if (event instanceof InputEvent && event.isComposing) composing = input;
          refresh(composing !== input);
        });
        listen('compositionstart', event => {
          if (event.target !== control()) return;
          composing = event.target;
          refresh(false);
        });
        listen('compositionend', event => {
          if (event.target !== control()) return;
          composing = null;
          refresh(true);
        });
        listen('reset', event => {
          const input = control();
          if (input instanceof HTMLInputElement && event.target === input.form) refresh(false);
        });
        return () => {
          const input = control();
          return input instanceof HTMLInputElement && input !== composing
            && input.value.search(item.pattern) !== -1;
        };
      }
    }
  }

  const read = rule === undefined ? () => true : compile(rule);
  signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true });
  report(read(), 'enter');
  return read;
}
```

`clicked` 记录本步是否点过目标。`event.composedPath()` 包含被点的图标及其沿途的父元素，所以点目标里面的图标也算。`refresh(true)` 先同步状态，等本轮点击处理结束后再复查并报告 `action`。`observeStepRule` 返回的函数供引导随时复查，切步时取消旧监听。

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

## 3. 在 `tips.ts` 声明步骤类型，然后改 `id: 4`

### 3.1 移动原有的类型声明

1. 打开 `index.ts`，在顶部搜 `type Steps = {`。从这一行开始，选到 `const initialize =` 上方结束这个类型的 `};` 为止，剪切这段类型声明。
2. 打开 `tips.ts`，搜 `const tips = {`，把刚剪切的类型贴在它的**上一行**。把贴过来的第一行 `type Steps = {` 替换为 `export type LegacyStep = {`。里面的 `id`、`selector`、`rule` 等成员照原样保留。如果先前已经移过并改了名，直接定位已有的 `export type LegacyStep`。
3. **新增一行。** 回到 `tips.ts` 文件第一行，插入下面的类型导入。

```ts
import type { StepProgress } from './step-progress';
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

### 3.2 在 `LegacyStep` 下方新增 `Steps`，给数组加类型检查

在 `tips.ts` 搜 `const tips = {`。把光标放在这行的行首，在它**上方**插入下面整段。插好后，从上往下应看到 `export type LegacyStep`、`export type Steps`、`const tips`，三项都在文件最外层。

```ts
export type Steps =
  | (LegacyStep & { advanceOn?: never })
  | (Omit<LegacyStep, 'rule' | 'stepButtonEnable'> & StepProgress & {
      stepButtonEnable?: never;
    });
```

第一项接收原有步骤。第二项沿用原来的目标、标题等字段，并使用 `StepProgress` 决定推进方式。`stepButtonEnable?: never` 让编译器指出同一步里重复配置按钮的情况。

> **练习 4 · 让编译器发现两个开关同时出现**
>
> ```ts
> type Settings =
>   | { stepButtonEnable: boolean; advanceOn?: never }
>   | { advanceOn: 'ruleMatch' | 'nextButton'; stepButtonEnable?: never };
> const settings: Settings = { advanceOn: 'ruleMatch', stepButtonEnable: true };
> ```
>
> **要求**　在草稿里删掉对象中的一个字段，让配置通过类型检查并仍然表达“点击达标后自动前进”。保留下来的字段应是 `advanceOn`。

**替换数组末行。** 在 `tips.ts` 找到 `steps: [`，沿数组向下找到最后一个步骤 `id: 99`。在这个步骤的 `},` 之后，找到**关闭整个 steps 数组**的 `],`，把那一行替换为下面这一行。如果已经有 `satisfies Steps[]`，核对一次即可。

```ts
] satisfies Steps[],
```

> **练习 5 · 找出模式拼写错误**
>
> ```ts
> type Setting = { advanceOn: 'nextButton' | 'ruleMatch' };
> const steps = [
>   { advanceOn: 'nextbutton' },
> ] satisfies Setting[];
> ```
>
> **要求**　在草稿里只改一个字母的大小写，让数组通过类型检查。拼写正确后，第一项就能用 `'nextButton'` 匹配。

### 3.3 只替换 `id: 4` 的两个字段

在 `tips.ts` 搜 `id: 4,`。只在这个对象的花括号内，**删除** `stepButtonEnable: true,`，再把原来的 `rule: 'click' as const,` **替换**成下面两行。两行都与 `id` 同级。对照改完的对象，原来那行 `selector` 应逐字相同。

```ts
rule: { type: 'click' },
advanceOn: 'ruleMatch',
```

> **练习 6 · 目标相同，改成点按钮前进**
>
> ```js
> const step = { rule: { type: 'click' }, advanceOn: 'ruleMatch' };
> console.log(step.rule.type, step.advanceOn);
> ```
>
> **要求**　只改这份练习配置，使输出变成 `click nextButton`。真实项目第 4 步保留正文的自动推进模式。

## 4. 在 `index.ts` 改两处 `if`，控制「次へ」是否出现

截图里已经有气泡 `createBubble()` 和居中弹窗 `createPopup()`。搜 `const updateBox =` 可以看到调用位置。找不到目标或目标没有布局区域时，现有代码执行 `box.append(createPopup());`，否则调用 `createBubble()`。本节改的是两个现有函数往内容区放哪些元素。

### 4.1 替换第一行导入

打开 `index.ts`，搜原来的 `import tips from './tips';`。把这**一行替换成两行**。往下看，`initialize` 中原有的 `const steps: Steps[] = [];`、遍历 `tips.steps` 和 `start(steps)` 都可以直接使用刚导入的类型。

```ts
import tips, { type LegacyStep, type Steps } from './tips';
import { observeStepRule } from './step-progress';
```

> **练习 7 · 找到必须在运行时导入的名字**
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

### 4.2 在 `start` 里新增 `showsNext`

在 `index.ts` 搜 `const start = (steps: Steps[]): void => {`。在这个函数内找到 `let ruleController: AbortController | undefined;`，把下面整段贴在这行的**下一行**，在原来的 `const createForOverlay =` 之前。`showsNext` 每次收到一项步骤配置，返回当前气泡或弹窗是否应该放入「次へ」。

```ts
const showsNext = (step: Steps): boolean =>
  step.advanceOn === undefined
    ? step.stepButtonEnable === true
    : step.advanceOn === 'nextButton';
```

> **练习 8 · 三种配置各显示几个按钮**
>
> ```js
> const cases = [
>   { stepButtonEnable: true },
>   { advanceOn: 'ruleMatch' },
>   { advanceOn: 'nextButton' },
> ];
> const shows = step => step.stepButtonEnable === true;
> console.log(cases.map(shows));
> ```
>
> **要求**　补全 `shows` 的判断。有 `advanceOn` 时按该字段判断，否则读旧字段。三项期望结果依次是 `[true, false, true]`。

### 4.3 改气泡里的判断

在 `index.ts` 搜 `bubbleContent.append(closeButton, title, message, stepButton);`。它的**上一行**是 `if (steps[currentStep].stepButtonEnable) {`。只把这行替换成 `if (showsNext(steps[currentStep])) {`。改完的原地对照如下，两条 `append` 的接收者都是 `bubbleContent`。再下一句仍应是 `bubble.append(bubbleContent, arrow);`。

```ts
if (showsNext(steps[currentStep])) {
  bubbleContent.append(closeButton, title, message, stepButton);
} else {
  bubbleContent.append(closeButton, title, message);
}
```

> **练习 9 · 没有下一步按钮时，气泡仍要显示标题**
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

### 4.4 改居中弹窗里的判断

继续在 `index.ts` 搜 `popup.append(closeButton, title, message, stepButton);`。把它**上一行**的 `if (steps[currentStep].stepButtonEnable) {` 替换成 `if (showsNext(steps[currentStep])) {`。核对两个分支都向 `popup` 放内容，向下仍能看到 `return popup;`。

```ts
if (showsNext(steps[currentStep])) {
  popup.append(closeButton, title, message, stepButton);
} else {
  popup.append(closeButton, title, message);
}
```

> **练习 10 · 确认按钮进了实际返回的容器**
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

### 4.5 新增复查函数的变量和设置按钮状态的函数

回到第 4.2 节的 `showsNext`。找到它最后一行 `: step.advanceOn === 'nextButton';`，在这个分号所在行的**下一行**贴入下面整段，与 `showsNext` 同一级。`readCurrentRule` 保存本步的复查函数。`setNextEnabled` 接收已经算好的结果，设置按钮能否点击及其颜色。

```ts
let readCurrentRule: (() => boolean) | undefined;

const setNextEnabled = (enabled: boolean): void => {
  stepButton.disabled = !enabled;
  stepButton.style.backgroundColor = enabled ? 'rgb(88 161 255)' : 'gray';
};
```

> **练习 11 · 让按钮的 disabled 和颜色始终一致**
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

## 5. 在 `index.ts` 绑定本步规则，并在离开时取消监听

### 5.1 在 `buttonValidation` 的第一行换一个类型名

在 `index.ts` 搜 `const buttonValidation = (step: Steps, target: HTMLElement | null): void => {`。把这一行里的 **`step: Steps` 替换成 `step: LegacyStep`**。完整的第一行应是下面这样。

```ts
const buttonValidation = (step: LegacyStep, target: HTMLElement | null): void => {
```

换完后，下一行仍是你的注释 `// クリックルールの判定`，再往下仍能找到 `const isClickRule = step.rule === 'click';` 和原来的 `change` 监听。这几行继续处理旧配置。例如第 3 步仍是旧的点击规则，达标后点「次へ」才走。

> **练习 12 · 把旧步骤和新步骤分开**
>
> ```ts
> type OldStep = { rule: 'click' };
> type NewStep = { rule: { type: 'click' } };
> function oldClick(step: OldStep | NewStep): 'click' {
>   return step.rule;
> }
> ```
>
> **要求**　假定这个函数只接受旧步骤。只改参数类型，保留函数体，使 `oldClick({ rule: 'click' })` 通过类型检查，同时传入新格式会报错。

### 5.2 在 `const proceedToStep =` 的正上方插入 `bindProgress`

1. 搜完整的 `const proceedToStep = (index: number): void => {`。把光标放在这一行第一个 `c` 的前面。
2. 向上看，上一个函数是刚改过的 `buttonValidation`，已经用 `};` 结束。把下面**整个新函数**插在这两个函数中间，让两个 `const` 处于同一层缩进。
3. 往下核对三个函数的顺序应是 `buttonValidation` → `bindProgress` → `proceedToStep`，都位于 `start` 里面。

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

没有写 `advanceOn` 的步骤会走开头那次 `buttonValidation(step, target)`。第 4 步走 `ruleMatch`，只有来自本步操作的 `action` 且结果为真才自动前进。第 5 步将走 `nextButton`，这一支只调用 `setNextEnabled(matched)`。`getStepTarget()` 优先用进入本步时找到的元素，如果它已被移除，再按本步原有的 `selector` 查找。

> **练习 13 · 初次读取条件时，不应自动跳步**
>
> ```js
> const notifications = [
>   [true, 'enter'],
>   [true, 'refresh'],
>   [true, 'action'],
>   [false, 'action'],
> ];
> const shouldAdvance = ([matched, reason]) => matched;
> console.log(notifications.map(shouldAdvance));
> ```
>
> **要求**　在自动推进模式下补全 `shouldAdvance`。只有第三条通知允许前进，期望输出 `[false, false, true, false]`。

你的截图里 `buttonValidation` 有 `step`、`target` 两个参数，上面按这个签名调用。如果手上是更早教程的单参数版本，则第 5.1 节只改它现有的 `step` 类型，并在上面旧配置的分支写 `buttonValidation(step);`。

### 5.3 在 `proceedToStep` 里面改三处

**第一处，新增一行。** 搜 `const proceedToStep = (index: number): void => {`。它下面原本第一条判断是 `if (index >= steps.length) {`。在函数的开头、这个 `if` 的**上一行**插入下面这句。这样即使这次已经是最后一步，离开时也会取消上一个步骤的监听。

```ts
ruleController?.abort();
```

> **练习 14 · 取消旧步骤之后，再点也不应计数**
>
> ```js
> const events = new EventTarget();
> const controller = new AbortController();
> let count = 0;
> events.addEventListener('click', () => count++, { signal: controller.signal });
> events.dispatchEvent(new Event('click'));
> // 在此处补一行
> events.dispatchEvent(new Event('click'));
> console.log(count);
> ```
>
> **要求**　在注释处用现有的控制器取消监听。第一次点击要计数，第二次点击后总数仍应是 `1`。

**第二处，删除一行。** 在同一个 `proceedToStep` 里搜 `currentStep = index;`。紧随其后、在 `stepButton.textContent =` 上方的 `buttonValidation(step, target);` 是旧调用，删掉这一行。第 5.2 节 `bindProgress` 里还应有一次同名调用，用来处理旧步骤。

> **练习 15 · 辨认哪次旧调用会重复绑定**
>
> ```js
> const calls = [];
> const old = () => calls.push('old');
> const bind = legacy => legacy ? old() : calls.push('new');
> function enter(legacy) {
>   old();
>   bind(legacy);
> }
> enter(true);
> enter(false);
> console.log(calls);
> ```
>
> **要求**　只删 `enter` 里的一行，使依次进入旧步、新步时输出 `['old', 'new']`。不要删掉 `bind` 中处理旧步的调用。

**第三处，新增一行。** 仍在 `proceedToStep` 里，向下找到这个函数末尾的 `updateBox(updatedMask, target);`。紧跟它插入 `bindProgress(step, target);`，然后才是结束本函数的 `};`。末尾两行应如下。`handleResize` 里也有相同的 `updateBox` 调用，那里只负责重绘。

```ts
updateBox(updatedMask, target);
bindProgress(step, target);
```

`cleanUp` 中已经有 `ruleController?.abort();`。关闭引导也会取消监听。调整窗口大小只重画当前气泡和遮罩，不会把本步已记录的点击清零。

> **练习 16 · 切步要绑定，重画两次也只绑定一次**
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

### 5.4 替换原来的「次へ」监听

在 `index.ts` 底部搜 `proceedToStep(currentStep);`。其下方是 `stepButton.addEventListener('click', () => {`，里面原来只有 `proceedToStep(currentStep + 1);`。从 `stepButton.addEventListener` 这一行选到这个监听自己的 `});`，用下面整段**替换**。再往下的 `closeButton.addEventListener` 仍是关闭引导的监听。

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

改后全文搜 `stepButton.addEventListener('click'` 应只找到一处。这个入口会在点击当时调用 `readCurrentRule()`。如果结果已经变回无效，就禁用按钮并停在本步。

> **练习 17 · 按下按钮时，按最新结果决定是否前进**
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

## 6. 在页面上验收

1. 保存，按项目原来的方式编译并刷新页面，从第 1、2 步点「次へ」，到第 3 步点击原来要求的目标，再点「次へ」进入第 4 步。这样也验证了旧步骤仍然可用。
2. 到第 4 步，看气泡里是否已隐藏「次へ」。点击其他可操作的元素，仍应停在第 4 步。
3. 单击第 4 步自己的目标或它里面的图标一次。页面原来的点击行为应照常执行，引导随即进入第 5 步，并停在那里。
4. 要单独验证另一种走法，可以在测试副本里只把第 4 步的 `advanceOn` 临时改为 `'nextButton'`。重新进入第 4 步，按钮应禁用。点目标后按钮启用，调整窗口大小后仍在第 4 步，点击「次へ」才进第 5 步。测试副本验完后把这项改回 `'ruleMatch'`。

第 5 步的操作写在同一文件夹的 `02-input.md`。文本输入篇也保存了它自己的一份完整代码。
