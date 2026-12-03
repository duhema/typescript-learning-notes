# 任务 2 · 文本、单选与复选达标后，按「次へ」继续

第 5 步输入文字，第 6、7、8 步依次选颜色、字体、印刷方式。每步只查自己的规则。自己的条件成立，按钮亮，用户再点「次へ」才前进。

已经照上一版做过的项目，更新第 1 节的规则、第 2 节的文件，以及文末 B.1 的导入和 C.1 的调用。第一次从截图原版接入时，按文末 A～C 完成配置，再按第 6 节验收。这一篇包含所需的代码副本。每道练习都在空白标签页的控制台或项目外的 TypeScript 草稿中做，可以全部跳过。

## 1. 给 `tips.ts` 中的第 5 步配置文本规则

搜 `id: 5,`。保留指向原文本框的 `selector` 整行。在这个对象里，把 `stepButtonEnable: true,` 换成下面两行。已有 `rule` 和 `advanceOn` 时直接核对，避免在同一对象里写两次。

```ts
rule: { type: 'input', pattern: /\S/ },
advanceOn: 'nextButton',
```

`/\S/` 匹配任意一个非空白字符。输入 `山` 或粘贴前后带空格的 `山田` 就能点「次へ」。删光或只剩空格时，按钮禁用。

> **练习 1 · 逐个检查输入值**
>
> ```js
> const pattern = /\S/;
> const values = ['', '   ', '山', ' 山田 '];
> console.log(values.map(value => pattern.test(value)));
> ```
>
> **要求**　运行后应得到 `[false, false, true, true]`。把最后一个值换成一个空格再试一次。

## 2. 在 `step-progress.ts` 加入规则判断

打开或新建同目录的 `step-progress.ts`。把下面的导入合并到文件顶部，在模块顶层加入或替换 `bindStepEvents`。已有的 `start`、气泡方法等继续保留，本段使用的类型放在 `tips.ts`（见 A.1）。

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

文本框触发原生 `input` 事件时，`input.value.search(item.pattern) !== -1` 直接给出结果。打字、粘贴和删除都走这一行。

> **练习 2 · 让按钮跟着输入变化**
>
> ```js
> const input = document.createElement('input');
> const next = document.createElement('button');
> const pattern = /\S/;
> next.textContent = '次へ';
> next.disabled = true;
> input.addEventListener('input', () => {
>   next.disabled = !pattern.test(input.value);
> });
> document.body.append(input, next);
> ```
>
> **要求**　在空白标签页的控制台运行。输入一个字，按钮立即可用。把这个字删掉，按钮立即禁用。

## 3. 分别修改第 6、7、8 步的单选组

1. 在 `tips.ts` 搜 `id: 6,`。找到这项里的 `rule: {`，在这个左花括号的后面加入下面一行。
2. 把同一 `rule` 里的 `radioSelector` 改成 `name`，保留原字符串和 `checked: true`。把该步骤的 `stepButtonEnable: true,` 换成 `advanceOn: 'nextButton',`。
3. 在 `id: 7,` 和 `id: 8,` 各自执行一次。三个对象里的 `name` 取各自原来的值，`selector` 逐行保留。旧字段已经换过时，直接核对最终配置。

```ts
type: 'radio',
```

> **练习 3 · 识别默认勾选的空值项**
>
> ```js
> const group = [
>   { value: '', checked: true },
>   { value: 'red', checked: false },
> ];
> const valid = () => group.some(option => option.checked && option.value !== '');
> console.log(valid());
> group[0].checked = false;
> group[1].checked = true;
> console.log(valid());
> ```
>
> **要求**　先预测两次输出，再运行核对，应依次为 `false` 和 `true`。把选中状态切回第一项，第三次调用 `valid()` 应返回 `false`。

截图中 `checked=""` 是布尔属性，表示默认勾选。当前状态要读 `input.checked`。默认项 `value=""`，其他可选项有非空 `value`。第 6 步会在自己的目标内按类型和 `name` 找到选项，再检查是否至少有一个有效选项**现在已选中**。切到第 7 步时改查字体组。如果某步指定的是单个 radio，改选同组另一项时会复查这个 radio。它本来就没选中、这次也没变时，自动步骤会停在原处。

## 4. 复选框规则

在 `tips.ts` 找到专门检查复选框的步骤。它原有的 `selector` 可以指向一个复选框，也可以指向这一组复选框的容器。在该步骤内写下面两行。若容器内有多组复选框，在 `rule` 内加上 `name`，填本组真实的 HTML `name`。

```ts
rule: { type: 'checkbox' },
advanceOn: 'nextButton',
```

> **练习 4 · 取消一个选项后，按钮还能不能点**
>
> ```js
> const a = { value: 'a', checked: false };
> const b = { value: 'b', checked: false };
> const options = [a, b];
> const canContinue = () => options.some(option => option.value !== '' && option.checked);
> const result = [canContinue()];
> for (const option of [a, b, a, b]) {
>   option.checked = !option.checked;
>   result.push(canContinue());
> }
> console.log(result);
> ```
>
> **要求**　依次对应选中 0、1、2、1、0 个有效选项。输出应为 `[false, true, true, true, false]`。增加一个已勾选但 `value` 为空的对象，再运行，结果应相同。

检查单个复选框时，用它当前的 `input.checked` 对照本步配置的 `checked`。`true` 要求勾上，`false` 要求取消勾选。上例省略 `checked`，默认要求 `true`。按你给这组定的规则，选中任意一个非空值选项就点亮「次へ」，同时选中两个也保持点亮，最后一个取消时熄灭。如果另一步明确配置了整组 `checked: false`，则组中必须存在有效选项，且有效选项全部未勾选。

## 5. AND／OR 组合规则

第 5 步只配第 1 节的文本正则。下面在独立的测试步骤里，用「预览」按钮和「确认」复选框练习组合规则。`and` 要求两项都满足，`or` 只要其中一项满足。

在测试页面放入这两个控件。

```html
<button id="demo-preview" type="button">预览</button>
<label><input id="demo-confirm" type="checkbox" value="yes">确认</label>
```

给测试步骤配置以下规则。`target` 填各自控件的选择器。先用 `and`，再把它换成 `or`，按第 6.3 节的表格分别验证。

```ts
rule: {
  type: 'and',
  rules: [
    { type: 'click', target: '#demo-preview' },
    { type: 'checkbox', target: '#demo-confirm' },
  ],
},
advanceOn: 'nextButton',
```

> **练习 5 · 分别算出 AND 和 OR 的结果**
>
> ```js
> const cases = [[false, false], [true, false], [false, true], [true, true]];
> for (const [clicked, checked] of cases) {
>   console.log(clicked && checked, clicked || checked);
> }
> ```
>
> **要求**　第一列表示两条条件都满足，第二列表示至少一条满足。先手算四行，再运行核对，依次应为 `false false`、`false true`、`false true`、`true true`。

点过「预览」后，这条点击条件在本步内保持成立。「确认」取复选框当前的勾选状态。

## 6. 在页面上逐项验收

保存并按项目原来的方式编译。若原项目还在调用 `buttonValidation` 或步骤类型仍叫 `LegacyStep`，先执行下方的“从原代码接入”。

### 6.1 文本与单选步骤

| 当前步骤 | 实际操作 | 预期结果 |
| --- | --- | --- |
| 5 · 文本 | 空值进入 → 输入三个空格 → 粘贴 `山田` → 删光 | 禁用 → 禁用 → 启用 → 禁用，全程停在第 5 步 |
| 5 · 预填 | 进入前已有合格值，随后点一次「次へ」 | 进入时已启用，点击后才到 6 |
| 6 · 颜色 | 勾选默认空值项 → 选真实颜色 → 换回空值项 → 再选颜色 | 禁用 → 启用 → 禁用 → 启用 |
| 7、8 · 字体、印刷方式 | 进入只有默认空值项的下一组，再选本组有效选项 | 每步重新判断，在前一组做过的选择不会点亮本步按钮 |
| 离开后 | 进入下一步，再操作上一步的控件 | 新步骤按钮仍按新规则显示 |

### 6.2 单独验收复选框

使用第 4 节的一条 `checkbox` 规则。进入测试步骤时让本组有效选项全部未选。勾上第一项、再勾第二项、取消第一项、最后取消第二项。连同初始状态，「次へ」应依次为 **禁用 → 启用 → 启用 → 启用 → 禁用**。这四次操作都应停在本步。

### 6.3 单独验收 AND／OR

使用第 5 节的两个测试控件。每行都从「确认」未勾选、重新进入测试步骤开始。

| 操作 | `and` 的「次へ」 | `or` 的「次へ」 |
| --- | --- | --- |
| 两个控件都不动 | 禁用 | 禁用 |
| 只点「预览」 | 禁用 | 启用 |
| 只勾「确认」 | 禁用 | 启用 |
| 点「预览」并勾「确认」 | 启用 | 启用 |

验证最后一行后，取消勾选「确认」。`and` 应禁用，`or` 仍启用，因为「预览」已经点过。

## 从原代码接入

以下是本篇的独立接入副本。如果你从截图里的 `tips.ts`、`index.ts` 开始，请按 A、B、C 的顺序做完，再返回第 6 节验收。

## A. 在 `tips.ts` 统一配置所有现有步骤

### A.1 定义一个 `Steps` 类型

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

> **练习 6 · 区分类型和实际要调用的函数**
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

### A.2 给 `steps` 数组加类型检查

在 `tips.ts` 搜 `id: 99,`。向下找到最后一个步骤的 `},`，再下一行的 `],` 结束整个 `steps` 数组。只把这个 `],` 换成下面一行。已经相同就继续。保存后，编辑器会标出还需要迁移的步骤。

```ts
] satisfies Steps[],
```

> **练习 7 · 找出模式拼写错误**
>
> ```ts
> type Setting = { advanceOn: 'nextButton' | 'ruleMatch' };
> const steps = [
>   { advanceOn: 'nextbutton' },
> ] satisfies Setting[];
> ```
>
> **要求**　在草稿里只改一个字母的大小写，让数组通过类型检查。拼写正确后，第一项就能用 `'nextButton'` 匹配。

### A.3 从 `id: 1` 到 `id: 99` 逐项修改

每次搜表里的 `id`，只在这一项里改推进字段。原来写着 `stepButtonEnable: true,` 的地方用表里的 `advanceOn` 替换。若已有 `advanceOn` 则直接改它。表里的“省略”表示对象里没有 `rule` 这一项。标题、原有 `selector`、遮罩和气泡方向均沿用各项原值。

| `id` | 这一项的 `rule` 怎么改 | `advanceOn` 的值 |
| --- | --- | --- |
| 1、2、99 | 省略 | `'nextButton'` |
| 3、9 | 把原来字符串形式的点击规则换成 `rule: { type: 'click' },` | `'nextButton'` |
| 4 | 写 `rule: { type: 'click' },` | `'ruleMatch'` |
| 5 | 写 `rule: { type: 'input', pattern: /\S/ },` | `'nextButton'` |
| 6、7、8 | 在各自原有的 `rule: { ... }` 内加入 `type: 'radio',`，把键 `radioSelector` 改名为 `name`，右侧原有字符串和 `checked: true` 原样保留 | `'nextButton'` |

现在搜 `stepButtonEnable` 和 `radioSelector`，`tips.ts` 中应各有零处。第 6、7、8 步各有一组 radio，每组使用自己的 `name`。最后一个对象的业务编号是 99，实际前进时仍按数组顺序走。

## B. 在 `step-progress.ts` 改按钮的显示位置

### B.1 替换文件开头的导入

按目录中的[文件分工](../phase-2-rules.md#文件分工)整体移动原项目的 `initialize` 和 `start`。在 `step-progress.ts` 顶部，将第 2 节的类型导入合并成下面这一行。`initialize` 读取原步骤，`start` 里的方法直接调用本文件的 `bindStepEvents`。

```ts
import tips, { nextButtonColors, type ChoiceRule, type ControlRule, type StepRule, type Steps } from './tips';
```

已接入气泡篇时，在上面的 `./tips` 导入中保留 `bubbleSettings`。然后在原项目的 `index.ts` 入口导入 `initialize`，沿用原来的启动时机和调用参数。

```ts
import { initialize } from './step-progress';
```

> **练习 8 · 找到必须在运行时导入的名字**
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

### B.2 在 `start` 里保存当前步骤的检查函数

搜 `const start = (steps: Steps[]): void => {`。在它里面，找到 `let ruleController: AbortController | undefined;`。用下面整段替换这一行。若用过上一版，删除这里旧的 `showsNext`、`readCurrentRule` 和 `setNextEnabled`，再贴本段一次。下一个原有函数是 `createForOverlay`。

```ts
let ruleController: AbortController | undefined;
let readCurrentRule = (): boolean => false;

const setNextEnabled = (enabled: boolean): void => {
  stepButton.disabled = !enabled;
  stepButton.style.backgroundColor = enabled ? nextButtonColors.enabled : nextButtonColors.disabled;
};
```

> **练习 9 · 让按钮的 disabled 和颜色始终一致**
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

### B.3 改 `createBubble` 里已经存在的 `if`

搜 `bubbleContent.append(closeButton, title, message, stepButton);`。从它上一行的 `if` 起，到这个 `else` 的配对 `}` 止，用下面代码替换这一小段。其后仍是原来的 `bubble.append(bubbleContent, arrow);`。

```ts
if (steps[currentStep].advanceOn === 'nextButton') {
  bubbleContent.append(closeButton, title, message, stepButton);
} else {
  bubbleContent.append(closeButton, title, message);
}
```

> **练习 10 · 没有下一步按钮时，气泡仍要显示标题**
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

### B.4 改 `createPopup` 里已经存在的 `if`

搜 `popup.append(closeButton, title, message, stepButton);`。同样选中包住这行的整个 `if/else`，用下面这段替换。其后是原来的 `return popup;`。这两处决定气泡或居中弹窗要放入哪些元素。

```ts
if (steps[currentStep].advanceOn === 'nextButton') {
  popup.append(closeButton, title, message, stepButton);
} else {
  popup.append(closeButton, title, message);
}
```

> **练习 11 · 确认按钮进了实际返回的容器**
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

## C. 在 `step-progress.ts` 用当前步骤的规则决定如何推进

### C.1 用 `bindProgress` 替换旧的 `buttonValidation`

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

> **练习 12 · 一次操作只通知当前步**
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

### C.2 只在进入步骤时绑定一次

在 `const proceedToStep =` 内搜 `const step: Steps = steps[index];`。把 `ruleController?.abort();` 单独放在它的上一行，位于越界检查结束的 `}` 之后。若旧版已把这句放在 `proceedToStep` 的第一行，将它移到这个位置。这样会先结束上一步的监听，再替换界面。

继续在本函数内找到 `currentStep = index;`，删除原来的 `buttonValidation(step, target);`。若已有 `bindProgress(step, target);` 或 `bindProgress(step);`，先移除该次调用。然后在**本函数末尾**搜 `updateBox(updatedMask, target);`，把结尾改成下面三行。`handleResize` 里也有一行 `updateBox`，那一处只重画界面。

向上搜 `const cleanUp =`。在 `box.remove();` 上面应已有 `ruleController?.abort();`。缺少时在 `box.remove();` 前补上这一行。关闭和完成引导都会走这段清理。

```ts
  updateBox(updatedMask, target);
  bindProgress(step);
};
```

> **练习 13 · 切步要绑定，重画两次也只绑定一次**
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

### C.3 替换「次へ」原来的点击监听

在 `step-progress.ts` 的 `start` 里搜 `stepButton.addEventListener('click'`，从这一行选到该监听自己的 `});`，整体换成下面这段。紧随其后的 `closeButton.addEventListener` 保持原样。

```ts
stepButton.addEventListener('click', () => {
  if (ruleController?.signal.aborted || steps[currentStep].advanceOn !== 'nextButton') return;
  const matched = readCurrentRule();
  setNextEnabled(matched);
  if (matched) proceedToStep(currentStep + 1);
});
```

> **练习 14 · 按下按钮时，按最新结果决定是否前进**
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
