# 任务 2 · 文本、单选与复选达标后，按「次へ」继续

第 5 步输入文字，第 6、7、8 步依次选颜色、字体、印刷方式。每步只查自己的规则。自己的条件成立，按钮亮，用户再点「次へ」才前进。

已经接好 `bindProgress` 的项目，按第 1～5 节核对，并按第 6 节分别验收。若手里是截图原版或带 `LegacyStep` 的上一版，从第 1 节开始做，验收前完成文末的接入步骤。这一篇包含所需的代码副本。每道练习都在空白标签页的控制台或项目外的 TypeScript 草稿中做，可以全部跳过。

## 1. 给 `tips.ts` 中的第 5 步配置文本规则

搜 `id: 5,`。保留指向原文本框的 `selector` 整行。在这个对象里，把 `stepButtonEnable: true,` 换成下面两行。已有 `rule` 和 `advanceOn` 时直接核对，避免在同一对象里写两次。

```ts
rule: { type: 'input', pattern: /^(?=.*\S).{1,10}$/ },
advanceOn: 'nextButton',
```

> **练习 1 · 用空串、空格和长度边界验正则**
>
> ```js
> const pattern = /^(?=.*\S).{1,10}$/;
> const values = ['', '   ', '山田', '1234567890', '12345678901'];
> console.log(values.map(value => pattern.test(value)));
> ```
>
> **要求**　运行前先标出哪些值能通过。按顺序应是 `[false, false, true, true, false]`。再自己加一个含空格也含文字的值，验证它的结果。

这里按照片上的 `maxlength="10"` 写示例规则，允许 1～10 个 UTF-16 单元，且至少有一个非空白字符。普通汉字通常占一个单元，有些 emoji 占两个。需要验证特定业务格式时，只改本步骤的 `pattern`。

## 2. 保存本篇自己的 `step-progress.ts`

打开 `tips.ts` 同一目录里的 `step-progress.ts`。没有就新建，已有旧教学版本就将文件内容整体替换成下面这一段。如果已复制过相同的版本，直接进入第 3 节。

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

> **练习 2 · 让输入规则必须带正则**
>
> ```ts
> type Rule = { type: 'click' } | { type: 'input'; pattern: RegExp };
> const click: Rule = { type: 'click' };
> const input: Rule = { type: 'input' };
> ```
>
> **要求**　只改最后一行，让输入规则通过类型检查，正则要求恰好两个数字。应能接受 `'12'`，拒绝 `'123'`。

在 `if (item.type === 'input')` 里找到 `listen('input', ...)`。打字、删除、粘贴都会触发 `input`。日文输入法还在组词时，本输入项暂时不通过，提交后再判断。每次验证都读当前 `.value`，因此清空和预填都能按同一个正则判定。重置当前文本框所属的表单，也会在浏览器恢复默认值后复查本步。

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

只有某一步明确配置了多个条件，才使用组合规则。`and` 要求全部子条件成立，`or` 要求至少一条成立。下面用同一个文本框验证两条不同的条件。

1. 在测试用的页面副本中，打开 `tips.ts`，找到 `id: 5,` 的文本输入步骤。先保存第 1 节的原配置，以便练习完恢复。
2. 在这个步骤里，将 `rule` 和 `advanceOn` 两项换成下面的代码。两条子规则都沿用本步原有的 `selector`。第一条记录进入本步后有没有点过文本框，第二条读取文本框当前的值是否恰好为大写 `OK`。
3. 先用 `type: 'and'` 按第 6.3 节操作。再只把最外层的 `'and'` 换成 `'or'`，重新进入此步，按同一张表验证。

```ts
rule: {
  type: 'and',
  rules: [
    { type: 'click' },
    { type: 'input', pattern: /^OK$/ },
  ],
},
advanceOn: 'nextButton',
```

> **练习 5 · 分别算出 AND 和 OR 的结果**
>
> ```js
> const cases = [[false, false], [true, false], [false, true], [true, true]];
> for (const [clicked, textOK] of cases) {
>   console.log(clicked && textOK, clicked || textOK);
> }
> ```
>
> **要求**　第一列表示两条条件都满足，第二列表示至少一条满足。先手算四行，再运行核对，依次应为 `false false`、`false true`、`false true`、`true true`。

同一步需要检查不同元素时，可以在对应的子规则里写 `target`，填该条件的目标选择器。组合中的每条子规则各自返回一个判断结果。

## 6. 在页面上逐项验收

保存并按项目原来的方式编译。若 `index.ts` 还在调用 `buttonValidation` 或步骤类型仍叫 `LegacyStep`，先执行下方的“从原代码接入”。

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

使用第 5 节的点击和文本两条规则。对 `and`、`or` 各测一遍。每行都以重新进入本步、文本框为空开始，以便清除上一轮的点击记录。

| 对这个文本框做什么 | `and` 的「次へ」 | `or` 的「次へ」 |
| --- | --- | --- |
| 保持空框，也不点击 | 禁用 | 禁用 |
| 只点击空框 | 禁用 | 启用 |
| 用 Tab 键移入文本框，键入 `OK`，全程用键盘 | 禁用 | 启用 |
| 点击文本框并键入 `OK` | 启用 | 启用 |

验证最后一行时，再用键盘把文字删光。`and` 会熄灭，`or` 仍亮，因为本步已经发生过点击。测完后，在测试副本中恢复第 1 节的文本规则。

## 从原代码接入（已有新版 `bindProgress` 时跳过）

以下是本篇的独立接入副本。如果你从截图里的 `tips.ts`、`index.ts` 开始，请按 A、B、C 的顺序做完，再返回第 6 节验收。

## A. 在 `tips.ts` 统一配置所有现有步骤

### A.1 定义一个 `Steps` 类型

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
| 5 | 写 `rule: { type: 'input', pattern: /^(?=.*\S).{1,10}$/ },` | `'nextButton'` |
| 6、7、8 | 在各自原有的 `rule: { ... }` 内加入 `type: 'radio',`，把键 `radioSelector` 改名为 `name`，右侧原有字符串和 `checked: true` 原样保留 | `'nextButton'` |

现在搜 `stepButtonEnable` 和 `radioSelector`，`tips.ts` 中应各有零处。第 6、7、8 步各有一组 radio，每组使用自己的 `name`。最后一个对象的业务编号是 99，实际前进时仍按数组顺序走。

## B. 在 `index.ts` 改按钮的显示位置

### B.1 替换文件开头的导入

搜 `import tips`，将教程涉及的 `tips` 和 `step-progress` 导入改成下面两行，各出现一次。`initialize` 里原有的 `const steps: Steps[] = [];` 会用到这个类型。

```ts
import tips, { type Steps } from './tips';
import { observeStepRule } from './step-progress';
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
  stepButton.style.backgroundColor = enabled ? 'rgb(88 161 255)' : 'gray';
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

## C. 在 `index.ts` 用当前步骤的规则决定如何推进

### C.1 用 `bindProgress` 替换旧的 `buttonValidation`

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

`observeStepRule` 返回一个函数。手动步骤一进入就调用它，比如已有合格的预填值，按钮会立即亮。自动步骤只在本步的操作让条件成立时前进。自动步骤漏写 `rule` 时，错误信息会指出该步骤的 `id`。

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
> function enter() { render(); }
> function resize() { render(); }
> enter();
> resize();
> resize();
> console.log(log);
> ```
>
> **要求**　只改 `enter`，让它在显示之后绑定一次。期望顺序是 `['显示', '绑定', '显示', '显示']`。

### C.3 替换「次へ」原来的点击监听

在 `index.ts` 底部搜 `stepButton.addEventListener('click'`，从这一行选到该监听自己的 `});`，整体换成下面这段。紧随其后的 `closeButton.addEventListener` 保持原样。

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
> const canAdvance = () => value.length > 0;
> const wasValid = canAdvance();
> value = '';
> if (wasValid) step++;
> console.log(step);
> ```
>
> **要求**　只改 `if` 的判断，让清空后输出 `5`。再在独立草稿里把清空那行改成 `value = '山田'`，应输出 `6`。
