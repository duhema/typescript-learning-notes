# 网页操作引导 · 从点击目标到「次へ」

第 4 步点中目标，页面先执行原来的点击操作，然后引导进入第 5 步。第 5 步输入一个非空白字符，只会点亮「次へ」。用户点「次へ」后才进入第 6 步。两步共用同一套代码，差别写在 `tips.ts` 的两个字段里。

| 字段 | 在引导里回答的问题 | 例子 |
| --- | --- | --- |
| `rule` | 这一步做到什么才算通过？ | 点过目标、输入符合正则、选中本组有效项 |
| `advanceOn` | 通过之后怎么走？ | `'ruleMatch'` 自动前进，`'nextButton'` 启用「次へ」 |

## 文件分工

- **`tips.ts`** 放步骤、原有 `selector`、条件、推进方式和颜色。[配置示例](../examples/tips.ts)
- **`step-progress.ts`** 放下面的判断和监听，以及项目已有的 `initialize`、`start`、按钮、气泡和遮罩方法。[方法示例](../examples/step-progress.ts)
- **`index.ts`** 负责启动。如果 `initialize` 和 `start` 还在这个文件，先把两段完整定义和它们用到的界面方法、导入一起移到 `step-progress.ts`，保留原来的嵌套关系。给 `initialize` 加上 `export`。然后在 `index.ts` 的原调用上方加 `import { initialize } from './step-progress';`，沿用原调用的参数和时机。

下面每个练习都可跳过。用纸或空白草稿就能做，正文代码才需要放进项目。

## 1. 在 tips.ts 定义规则

搜 `const tips = {`。在它上面加入下面的类型和按钮颜色。如果已有同名定义，整段替换。如果旧 `type Steps` 还在 `index.ts`，删掉那一份。保留原项目额外使用的步骤字段。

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

> **可跳过的练习**　在纸上写一个“先点预览，再自己点下一步”的步骤。两项配置应分别是 `{ type: 'click' }` 和 `'nextButton'`。

在 `tips.ts` 搜 `id: 99,`，找到该项之后结束整个 `steps` 数组的 `],`，将它写成 `] satisfies Steps[],`。编辑器会指出每一步遗漏的字段。以下配置只改各步里的 `rule` 和 `advanceOn`，原有的 `selector` 逐字保留。

### 第 4 步和第 5 步

搜 `id: 4,`，用下面两行替换这一步的旧规则和推进字段（旧版叫 `stepButtonEnable`）。

```ts
rule: { type: 'click' },
advanceOn: 'ruleMatch', // 点中第 4 步目标就自动前进。
```

> **可跳过的练习**　假设预览按钮里有一个小图标。分别点图标和按钮旁边的空白，哪一次应进入第 5 步？只有图标那次。

搜 `id: 5,`，在这一步的同一位置换成下面两行。正则 `/\S/` 只要求有一个非空白字符。

```ts
rule: { type: 'input', pattern: /\S/ }, // 至少有一个非空白字符。
advanceOn: 'nextButton', // 通过后点亮按钮，等用户点击。
```

> **可跳过的练习**　用 `/\S/.test('   ')` 和 `/\S/.test(' 山 ')` 分别判断两次。预期为 `false`、`true`。第二次应点亮按钮，步骤仍是 5。

### 第 6～8 步分别检查自己的单选组

在 `tips.ts` 依次搜 `id: 6,`（颜色）、`id: 7,`（字体）、`id: 8,`（印刷方式）。在各自原有的 `rule: {` 里面加入下面一行。将旧键 `radioSelector` 改名为 `name`，右边原有的组名和 `checked: true` 原样保留。三步各自把推进方式设为 `advanceOn: 'nextButton'`。

```ts
type: 'radio',
```

> **可跳过的练习**　在纸上写下颜色组已选“红色”、字体组仍选默认项 `value=""`。进入字体这一步，按钮应禁用。选中有值的字体后才启用。

`input.checked` 是此刻的勾选状态。默认项也可以被勾选，所以还要看 `input.value`。空字符串是占位项。

### 复选框组

找到检查这组复选框的步骤，在它自己的 `rule` 和推进方式处替换下面两行。`selector` 可以指向单个选项或整组容器。若一个容器里有多组，在 `rule` 里填写本组原有的 `name`。

```ts
rule: { type: 'checkbox' },
advanceOn: 'nextButton',
```

> **可跳过的练习**　画 A、B 两个有值的选项。依次勾 A、勾 B、取消 A、取消 B。按钮应依次为启用、启用、启用、禁用。

### 一步明确配置了多条条件时才使用 AND／OR

下面是独立演示步骤的配置。在独立测试页的 `<body>` 里放下面两个控件。

```html
<button id="demo-preview" type="button">预览</button>
<label><input id="demo-confirm" type="checkbox" value="yes">确认</label>
```

> **可跳过的练习**　在空白 HTML 里试着点“确认”这两个字，观察复选框能否切换。

在这张测试页对应的 `tips.ts` 中，将下面两项放进**这个演示步骤**。`target` 只指定这一条条件检查哪个控件，普通单条件步骤沿用本步的 `selector`。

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

> **可跳过的练习**　只点预览时，`and` 的结果是什么？把同一例子改成 `or` 再判断。答案依次为 `false`、`true`。本步记住已经点过预览，复选框始终读现在的勾选状态。

原步骤表中，1、2、99 这类说明步骤可省略 `rule` 并设置 `'nextButton'`。3、9 这类先点击目标、再让用户自己前进的步骤使用 `{ type: 'click' }` 和 `'nextButton'`。前进时按数组中的下一个位置走。

## 2. 在 step-progress.ts 写判断和监听

在 `step-progress.ts` 开头搜 `from './tips'`。把下面用到的名字合进已有导入。已经接入气泡篇时，在同一条导入里保留 `bubbleSettings`。使用旧练习入口时也保留 `type LegacyStepRule`。

```ts
import tips, {
  nextButtonColors, // 运行时给按钮设置颜色。
  type ChoiceRule,
  type ControlRule,
  type StepRule,
  type Steps,
} from './tips';
```

> **可跳过的练习**　在纸上圈出这条导入中运行时会读取的两个值。答案是 `tips` 和 `nextButtonColors`，其余名字用于 TypeScript 类型检查。

搜 `export function bindStepEvents(`，把旧函数从声明到结束花括号替换成下面三段，依次复制。如果已用本版，替换范围从 `function inputsIn(` 开始，到 `bindStepEvents` 的结束花括号为止。如果是首次接入，把三段加在导入之后、`initialize` 之前。

### 怎样判断本组选项

目标是单个输入框就检查它自己，目标是容器就检查里面的输入框。普通循环遇到本组有值、且被勾选的选项就能确定结果。显式配置 `checked: false` 的步骤要求有有效选项，且有效选项全部未选。浏览器也可能因为用户改选同名、同表单的 radio，自动取消目标的勾选。

```ts
function inputsIn(target: Element) {
  if (target instanceof HTMLInputElement) return [target];
  return target.querySelectorAll('input');
}

function choiceMatches(rule: ChoiceRule, target: Element): boolean {
  // selector 可以指向一个输入框，也可以指向整组的容器。
  const inputs = inputsIn(target);
  const wantChecked = rule.checked !== false;
  let hasOption = false;
  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    // 空 value 是占位项，即使默认勾选也跳过。
    if (input.type !== rule.type || input.value === '') continue;
    if (rule.name !== undefined && input.name !== rule.name) continue;
    hasOption = true;
    if (input.checked) return wantChecked;
  }
  // 走到这里，所有有效项都未选。只有明确要求取消勾选的步骤才通过。
  return hasOption && !wantChecked;
}

function sharesRadioGroup(target: Element, field: HTMLInputElement): boolean {
  if (field.type !== 'radio' || !field.name) return false;
  const inputs = inputsIn(target);
  for (let i = 0; i < inputs.length; i++) {
    const radio = inputs[i];
    if (radio.type === 'radio' && radio.name === field.name && radio.form === field.form) return true;
  }
  return false;
}
```

> **可跳过的练习**　给三个选项写上“空值已勾选、A 未勾选、B 已勾选”。顺着循环走一遍，普通复选规则应在 B 返回 `true`。

### 怎样判断整步

`targetOf` 读取这条条件自己的 `target`，没有单独指定就取本步原有的 `selector`。`matchesRule` 对点击读“本步点过没有”，对输入读正则，对单选和复选读上面的方法。组合条件逐条判断，AND 遇到一条失败就能返回，OR 遇到一条成功就能返回。

```ts
function targetOf(item: ControlRule, stepSelector: string | undefined): Element | null {
  // 组合条件可指定自己的控件，其余条件沿用这一步原有的 selector。
  const selector = item.target ?? stepSelector;
  return selector ? document.querySelector(selector) : null;
}

function matchesRule(item: StepRule, stepSelector: string | undefined, clicked: ControlRule[]): boolean {
  if ('rules' in item) {
    // AND 有一项失败就结束，OR 有一项成功就结束。
    if (item.rules.length < 2) return false;
    for (const child of item.rules) {
      const passed = matchesRule(child, stepSelector, clicked);
      if (item.type === 'and' && !passed) return false;
      if (item.type === 'or' && passed) return true;
    }
    return item.type === 'and';
  }
  if (item.type === 'click') return clicked.includes(item);
  const target = targetOf(item, stepSelector);
  if (!target) return false;
  if (item.type === 'input') {
    if (!(target instanceof HTMLInputElement)) return false;
    if (target.type === 'radio' || target.type === 'checkbox') return false;
    // 找到匹配返回字符位置，找不到返回 -1。第 5 步的正则是 /\S/。
    return target.value.search(item.pattern) >= 0;
  }
  return choiceMatches(item, target);
}
```

> **可跳过的练习**　假设已经点过预览，确认框还没有勾选。顺着 `matchesRule` 走，AND 应在哪一条返回？OR 又在哪一条返回？

### 给本步配置的控件接上事件

`bindStepEvents` 接收当前一步的规则。文本框用 `input`，单选和复选用 `change`。点击需要先认出目标，等页面执行完它自己的点击处理，再通知引导。函数返回的 `read` 可以在点「次へ」时再读一次结果。

```ts
export function bindStepEvents(
  rule: StepRule | undefined,
  stepSelector: string | undefined,
  signal: AbortSignal,
  onChange: (matched: boolean) => void,
): () => boolean {
  if (!rule) return () => true;

  // 只收集当前步骤列出的条件，下一步会重新绑定。
  const clickRules: ControlRule[] = [];
  const textRules: ControlRule[] = [];
  const choiceRules: ChoiceRule[] = [];
  const clicked: ControlRule[] = [];

  function collect(item: StepRule): void {
    if ('rules' in item) {
      for (const child of item.rules) collect(child);
      return;
    }
    if (item.type === 'click') clickRules.push(item);
    else if (item.type === 'input') textRules.push(item);
    else choiceRules.push(item);
  }
  collect(rule);

  const read = () => matchesRule(rule, stepSelector, clicked);
  let lastResult = read();
  function check(): void {
    lastResult = read();
    onChange(lastResult);
  }

  if (textRules.length) {
    window.addEventListener('input', event => {
      for (const item of textRules) {
        if (targetOf(item, stepSelector) === event.target) {
          check();
          return;
        }
      }
    }, { signal });
  }

  if (choiceRules.length) {
    window.addEventListener('change', event => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement)) return;
      for (const item of choiceRules) {
        if (field.type !== item.type || (item.name !== undefined && field.name !== item.name)) continue;
        const target = targetOf(item, stepSelector);
        if (!target) continue;
        // 浏览器也会因容器外的同组 radio 被选中而取消这里的勾选。
        if (target.contains(field) || (sharesRadioGroup(target, field) && read() !== lastResult)) {
          check();
          return;
        }
      }
    }, { signal });
  }

  if (clickRules.length) {
    // 捕获时记住点中的目标。页面的点击处理可能会换掉这个按钮。
    let matchedClick: Event | undefined;
    window.addEventListener('click', event => {
      for (const item of clickRules) {
        const target = targetOf(item, stepSelector);
        if (target && event.composedPath().includes(target)) {
          if (!clicked.includes(item)) clicked.push(item);
          matchedClick = event;
        }
      }
    }, { capture: true, signal });
    // 冒泡到 window 时页面已处理点击，这时才通知引导向前走。
    window.addEventListener('click', event => {
      if (event === matchedClick) {
        matchedClick = undefined;
        check();
      }
    }, { signal });
  }
  return read;
}
```

> **可跳过的练习**　画出第 4 步的一次点击，按顺序标上“认出目标 → 页面打开预览 → 引导进入第 5 步”。再画第 5 步输入一个字，最后一格应写“启用按钮”。

## 3. 在 start 里接上「次へ」

在 `step-progress.ts` 搜 `const start =`。以下改动都在它的函数体内。找到原有的 `stepButton` 声明，在能使用它的位置、`createForOverlay` 之前放下面这段。若已有 `ruleController`、`readCurrentRule` 和 `setNextEnabled`，整体替换它们。

```ts
let ruleController: AbortController | undefined;
let readCurrentRule = (): boolean => false;

const setNextEnabled = (enabled: boolean): void => {
  stepButton.disabled = !enabled;
  stepButton.style.backgroundColor = enabled ? nextButtonColors.enabled : nextButtonColors.disabled;
};
```

> **可跳过的练习**　在草稿里写 `enabled = false`，推算按钮的 `disabled` 和颜色。应得到 `true` 和灰色。

在 `createBubble` 里搜 `bubbleContent.append(closeButton, title, message, stepButton)`。从包住它的旧 `if` 到整个 `else` 的结束花括号，换成下面这段。往下保留原来的 `bubble.append(bubbleContent, arrow)`。

```ts
bubbleContent.append(closeButton, title, message);
// 手动前进的步骤才把「次へ」放进气泡。
if (steps[currentStep].advanceOn === 'nextButton') bubbleContent.append(stepButton);
```

> **可跳过的练习**　在纸上各画一个第 4 步和第 5 步的气泡。两步都有标题和正文，只有第 5 步要画「次へ」。

在 `createPopup` 里搜 `popup.append(closeButton, title, message, stepButton)`，同样用下面这段替换整段旧 `if/else`，保留后面的 `return popup`。

```ts
popup.append(closeButton, title, message);
// 居中弹窗也根据本步的 advanceOn 决定是否放入按钮。
if (steps[currentStep].advanceOn === 'nextButton') popup.append(stepButton);
```

> **可跳过的练习**　给一个没有条件的说明弹窗配置 `'nextButton'`。数一数应有几个子项，答案是四个。

搜 `const bindProgress =`（原版搜 `const buttonValidation =`）。从该声明到 `const proceedToStep =` 之前，用下面一段替换。进入有按钮的步骤时读一次，所以预填的合格文字也能立刻点亮按钮。

```ts
const bindProgress = (step: Steps): void => {
  if (step.advanceOn === 'ruleMatch' && !step.rule) {
    throw new Error('第 ' + step.id + ' 步自动前进需要配置 rule');
  }
  ruleController = new AbortController();
  readCurrentRule = bindStepEvents(step.rule, step.selector, ruleController.signal, matched => {
    // 第 5 步只改变按钮状态，第 4 步点中目标后才自动进入下一步。
    if (step.advanceOn === 'nextButton') {
      setNextEnabled(matched);
    } else if (matched) {
      proceedToStep(currentStep + 1);
    }
  });
  if (step.advanceOn === 'nextButton') setNextEnabled(readCurrentRule());
};
```

> **可跳过的练习**　设 `matched = true`。分别代入两种 `advanceOn`，找出哪一行点亮按钮、哪一行走到下一步。

在 `proceedToStep` 里搜 `const step: Steps = steps[index];`，在它上一行加入 `ruleController?.abort();`，放在原有的越界检查之后。这样上一组监听在换步时就结束。删除旧的 `buttonValidation(step, target);`。在这个函数末尾搜 `updateBox(updatedMask, target);`，把结尾整理成下面两行，保留原来的结束花括号。在 `cleanUp` 的 `box.remove();` 前也加上 `ruleController?.abort();`。

```ts
updateBox(updatedMask, target);
bindProgress(step);
```

> **可跳过的练习**　引导从 4 进入 5，随后用户拖动窗口两次。第 5 步的 `bindProgress` 应执行一次。

最后在 `start` 里搜 `stepButton.addEventListener('click'`，从这一行到监听结束的 `});`，用下面一段替换。按钮被点击时再读一次当前条件。

```ts
stepButton.addEventListener('click', () => {
  if (ruleController?.signal.aborted || steps[currentStep].advanceOn !== 'nextButton') return;
  // 点击「次へ」时读最新输入，仍然合格才前进。
  const matched = readCurrentRule();
  setNextEnabled(matched);
  if (matched) proceedToStep(currentStep + 1);
});
```

> **可跳过的练习**　假设程序刚把合格的文字改成了空格，按钮还亮着。顺着这几行读，结果应是按钮熄灭，仍停在第 5 步。

## 4. 从第 4 步走一遍

| 当前步骤 | 实际操作 | 应看到的结果 |
| --- | --- | --- |
| 4 · 点击 | 点别处，再点目标里的图标 | 第一次留在 4，第二次执行页面点击并只前进一次到 5 |
| 5 · 输入 | 输入空格、粘贴一个字、删光、重新输入 | 按钮依次禁用、启用、禁用、启用，全程留在 5。点「次へ」才到 6 |
| 6～8 · 单选 | 各组从默认空值切到有值选项，再换回空值 | 每步只看本组，按钮从禁用变启用再变禁用 |
| 复选框组 | 勾一个、勾第二个、再全部取消 | 前两次都启用，全部取消后禁用 |
| 独立组合步骤 | 只完成一条，再完成两条 | AND 需要两条都成立，OR 只需要一条成立 |
| 换步或关闭 | 再操作上一步的输入框 | 上一步的监听已经结束 |

同一个引导里的气泡方位、滚动监听和窗口缩放见单独的定位教程。[气泡四向定位与滚动监听](bubble-position-and-scroll.md)
