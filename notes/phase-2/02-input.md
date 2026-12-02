# 任务 2 · 第 5 步文本合格后，按「次へ」进入第 6 步

第 5 步的操作分两次。先在这一项原本指向的文本框输入合格内容，观察「次へ」从禁用变为可点，此时仍停在第 5 步。再点一次「次へ」，才进入第 6 步。

本篇接着已经能走到第 5 步的引导项目操作。`index.ts` 里应已有 `bindProgress` 和「次へ」的点击监听。下面直接给出本步的配置和一份完整的 `step-progress.ts`。每道练习都可跳过。做 JavaScript 练习时，在空白标签页的控制台一次只运行一题，换题前刷新空白页。TypeScript 练习放在项目目录之外的独立草稿里。

## 1. 在 `tips.ts` 的 `id: 5` 里，用两行替换一行

1. 打开 `tips.ts`，搜 `id: 5,`。确认自己所在的对象指向照片里 `id` 为 `InputName_01a_01` 的文本框。该步原有的 `selector` 整行照原样保留。
2. 截图中第 5 步已有 `stepButtonEnable: true,`，还没有 `rule`。选中**这个对象内**的 `stepButtonEnable: true,` 整行，用下面两行替换。两行均与 `id` 同级。已经照上一版改过时，直接核对最终两行即可。
3. 保存并检查 `id: 5` 里 `rule` 与 `advanceOn` 各出现一次。第 4 步继续用它自己的 `ruleMatch`。如果此时编辑器标出 `input` 类型错误，完成第 2 节后再一起编译。

```ts
rule: { type: 'input', pattern: /^(?=.*\S).{1,10}$/ },
advanceOn: 'nextButton',
```

示例正则要求 1～10 个 UTF-16 编码单元，至少有一个非空白字符。`^` 和 `$` 约束整个值，`(?=.*\S)` 排除纯空白。普通汉字通常占一个单位，部分 emoji 占两个。照片里的 `maxlength="10"` 限制输入长度，按钮仍需根据此刻的 `value` 判断空值、纯空格等情况。若实际业务另有格式，只改本步的 `pattern`。

> **练习 1 · 用空串、空格和长度边界验正则**
>
> ```js
> const pattern = /^(?=.*\S).{1,10}$/;
> const values = ['', '   ', '山田', '1234567890', '12345678901'];
> console.log(values.map(value => pattern.test(value)));
> ```
>
> **要求**　运行前先标出哪些值能通过。按顺序应是 `[false, false, true, true, false]`。再自己加一个含空格也含文字的值，验证它的结果。

## 2. 把本篇的 `step-progress.ts` 复制到项目里

### 2.1 复制整个文件

1. 在你做第 5 步的项目里找到 `tips.ts`。在同一文件夹打开 `step-progress.ts`。如果还没有这个文件，就用这个名字新建一个。
2. 新建文件时，将下面整个代码块复制进去并保存。从第一行 `export type StepRule =` 一直复制到最后一个 `}`。这份代码完整保存在输入篇里，可以直接从这里复制。
3. 如果项目里已经有这个文件，先对照。内容相同就跳过粘贴。若文件里有自己的修改，按下文核对 `StepRule` 里的 `input` 类型，以及 `switch (item.type)` 里的 `case 'input'`，将缺少的部分从下面这份代码复制到对应位置。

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

**核对输入类型。** 在刚保存的文件顶部找到 `export type StepRule =`。紧跟 `click` 类型的下一行应含有 `type: 'input'` 和 `pattern: RegExp`。这就是第 1 节能在 `tips.ts` 配置输入正则的原因。

> **练习 2 · 让输入规则必须带正则**
>
> ```ts
> type Rule = { type: 'click' } | { type: 'input'; pattern: RegExp };
> const click: Rule = { type: 'click' };
> const input: Rule = { type: 'input' };
> ```
>
> **要求**　只改最后一行，让输入规则通过类型检查，正则要求恰好两个数字。应能接受 `'12'`，拒绝 `'123'`。

### 2.2 核对打字、删除和粘贴时会发生什么

在刚才的完整代码里搜 `case 'input': {`。下面几行 `listen(...)` 已经写在文件中。可以按这张表对照它们各自处理的操作。

| 何时复查 | 第 5 步应出现什么 |
| --- | --- |
| 首次进入 | 读取已有值。预填内容合格时按钮马上可点，步骤仍为 5。 |
| 打字、粘贴、删除产生 `input` | 用新值复查，允许按钮从可点变回禁用。 |
| 输入法开始或结束组字 | `compositionstart` 后先禁用，`compositionend` 后按已确认的文字复查。 |
| 表单触发 `reset` | 浏览器恢复默认值后再读一次，与默认值对应的按钮状态一致。 |

> **练习 3 · 区别改值和收到 input 事件**
>
> ```js
> const field = document.createElement('input');
> const seen = [];
> field.addEventListener('input', () => seen.push(field.value));
> field.value = '山田';
> console.log(seen.length);
> // 在这里派发一次 input 事件
> console.log(seen.join(','));
> ```
>
> **要求**　只在注释处增加 `field.dispatchEvent(new Event('input'));`。第一处输出仍为 `0`，第二处才输出 `山田`。

**核对读取当前值的位置。** 刚复制的 `case 'input'` 末尾已经含有下面的返回函数。它每次被调用都重新取控件、读取当前 `value`，并检查输入法是否还在组字。看到它**一次**即可。

```ts
return () => {
  const input = control();
  return input instanceof HTMLInputElement && input !== composing
    && input.value.search(item.pattern) !== -1;
};
```

> **练习 4 · 让读取函数能看到清空后的值**
>
> ```js
> const field = document.createElement('input');
> field.value = '山田';
> const snapshot = field.value;
> const read = () => snapshot.length > 0;
> console.log(read());
> field.value = '';
> console.log(read());
> ```
>
> **要求**　只改 `read` 函数，让两次结果依次是 `true` 和 `false`。两次调用之间没有事件，区别来自函数读取的值。

## 3. 回 `index.ts` 核对按钮启用和进入第 6 步的两处判断

**第一处。** 搜 `if (step.advanceOn === 'nextButton') {`。它位于点击篇已加好的 `bindProgress`。这一分支只有 `setNextEnabled(matched);`，因此第 5 步收到合格的输入只会启用「次へ」。

**第二处。** 搜 `stepButton.addEventListener('click'`。整个 `index.ts` 应只找到点击篇底部已替换的那一处。在这个监听中找到下面三行，它们位于 `if (readCurrentRule) {` 内部。通过后才会运行更下方的 `proceedToStep(currentStep + 1);`。这两处都是核对，无需再注册监听。

```ts
const matched = readCurrentRule();
setNextEnabled(matched);
if (!matched) return;
```

> **练习 5 · 按钮亮了以后，文本又被清空**
>
> ```js
> const field = document.createElement('input');
> const next = document.createElement('button');
> let step = 5;
> field.value = '山田';
> next.disabled = false;
> next.addEventListener('click', () => {
>   // 在这里复查
>   step++;
> });
> field.value = '';
> next.click();
> console.log(step, next.disabled);
> ```
>
> **要求**　在注释处读 `field.value`。空串时禁用按钮并提前返回，使结果为 `5 true`。再把点击前的空串改成 `'山田'`，应得到 `6 false`。

## 4. 在第 5 步逐项验收

保存文件，按项目原来的方式编译并刷新。先按点击篇的流程从第 4 步点目标进入第 5 步，再按表格从上到下操作。

| 在第 5 步的文本框做什么 | 「次へ」应当怎样 | 应停在哪一步 |
| --- | --- | --- |
| 用空值进入，然后输入三个空格 | 两次均禁用 | 5 |
| 清空后粘贴 `山田` | 启用 | 5 |
| 删除全部文字 | 重新禁用 | 5 |
| 再输入 `山田`，暂时不按按钮 | 启用 | 5 |
| 点击已经启用的「次へ」 | 按第 6 步自己的配置刷新 | 6 |

另做一次预填验证。让文本框**在进入第 5 步之前**就有合格值，进入后按钮应立即启用，仍要亲自点击「次へ」才会前进。进入第 6 步后再改刚才的文本框，第 6 步的按钮应继续服从第 6 步自己的规则。
