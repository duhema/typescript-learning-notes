# 第 2 阶段 · 用 DOM 规则控制「次へ」

颜色、字体、印刷方式各有一组单选框。每组任选一个有值的选项就算完成。用户如果切回默认的空值项，「次へ」要当场变灰。点击规则的行为不同，用户在本步骤点过一次指定元素，这次点击就一直算数。两种条件可以出现在同一步里。

在 `tips.ts` 写清每步通过的条件，在 `step-rule.ts` 判断它们，在 `index.ts` 随步骤开始和结束监听。所有条件最终产生一个布尔值，同时控制 `button.disabled` 和按钮颜色。

## 1. 先看单选组为什么卡住

```html
<fieldset id="color-options">
  <label><input type="radio" name="color" value="" checked>未选择</label>
  <label><input type="radio" name="color" value="red">红色</label>
  <label><input type="radio" name="color" value="blue">蓝色</label>
</fieldset>
```

原来的 `querySelectorAll(...)` 返回 `NodeList`，随后执行 `input instanceof HTMLInputElement` 会得到 `false`，更新函数和 `change` 监听就都跳过去了。这里需要在本组中找 `:checked` 的那一个 input，再读取它当前的 `.value`。

| 颜色组当前状态 | 「次へ」 |
| --- | --- |
| 没有选项，或默认勾选了 `value=""` | 禁用 |
| 选了红色，或从红色换成蓝色 | 启用 |
| 从蓝色换回空值项 | 立即禁用 |

`step.selector` 指向整组容器，这样遮罩会露出所有可选项。`rule.name` 填这一组 input 的 HTML `name`。单个复选框需要比较真或假时，用 `type: 'checked'` 读取该控件的 `.checked`。HTML 里的 `checked` 属性表示初始值。

## 2. 在 tips.ts 描述每一步

将完整的 `step-rule.ts` 复制到与 `tips.ts`、`index.ts` 同一目录。下面的接入代码直接引用这个文件。[打开规则实现](../examples/step-rule.ts)

将原先 `index.ts` 顶部的 `type Steps` 移到 `tips.ts` 的 `const tips` 前，替换为下面的定义。

```ts
import type { StepRule } from './step-rule';

export type Steps = {
  id: number;
  title: string;
  message: string;
  selector?: string;
  maskEnable: boolean;
  spotlightEnable: boolean;
  stepButtonEnable: boolean;
  isbubbleOnLeft?: boolean;
  isbubbleOnRight?: boolean;
  isbubbleOnAbove?: boolean;
  isbubbleOnBelow?: boolean;
  rule?: StepRule;
};
```

在 `tips.steps` 数组的右方括号后加 `satisfies Steps[]`。数组结尾这一行就是 `] satisfies Steps[],`。这样编辑配置时，类型检查会直接指出哪条规则写错了。

| 现有配置 | 在该步骤填写的 `rule` 属性 |
| --- | --- |
| 说明页、结束页 | 省略 `rule` |
| 原来的 `rule: 'click' as const` | `rule: { type: 'click' }` |
| 目标是文本框，最多 10 个字符 | `rule: { type: 'input', pattern: /^(?=.*\S).{1,10}$/ }` |
| 目标是某组 radio 的容器 | `rule: { type: 'radio', name: 'color' }`，将 `color` 换成原 `radioSelector` 里存的组名 |
| 目标是单个 checkbox 或某个指定的 radio | `rule: { type: 'checked', checked: true }`，要求未勾选时填 `false` |

颜色、字体、印刷方式如果分成三步，每步填自己的组名。文本示例接受 1～10 个 UTF-16 码元，和文本框 `maxlength="10"` 的计数一致，并要求至少有一个非空白字符。需要匹配指定内容时，直接改该步的正则，例如 `/^ABC$/` 只接受 `ABC`。

如果文案指定了一个标签，`step.selector` 应定位到这个标签的固定属性。`li.active` 会随着用户的选择变化。比如实际 HTML 是 `<li data-side="front">前面</li>` 时，可以使用 `li[data-side="front"]`。验证时先激活另一项，点它应保持禁用，点「前面」才启用。这个属性名只是例子，接入时要核对页面 HTML。

## 3. 在 index.ts 接入现有步骤流程

把文件顶部的导入改成下面两行，`Steps` 的定义已经移到 `tips.ts`。

```ts
import tips, { type Steps } from './tips';
import { bindStepRule } from './step-rule';
```

在 `start` 内，用下面整个函数替换旧的 `buttonValidation`。`ruleController` 就用原来声明在 `start` 里的 `let ruleController: AbortController | undefined;`。

```ts
const buttonValidation = (step: Steps): void => {
  ruleController?.abort();
  ruleController = new AbortController();
  bindStepRule(step.rule, step.selector, stepButton, ruleController.signal);
};
```

在 `proceedToStep(index)` 里，紧跟 `currentStep = index;` 的调用改成 `buttonValidation(step);`。后面的遮罩和气泡照常使用它们自己的 `target`。`handleResize()` 只重画布局，绑定规则放在进入步骤时，才能让同一步已经发生的点击在窗口缩放后继续算数。

用下面的代码替换原来 `stepButton` 的点击监听。「次へ」被点击时，规则监听先在捕获阶段复核当前表单，随后这个监听读取按钮状态，决定能否切步。

```ts
stepButton.addEventListener('click', () => {
  if (!stepButton.disabled) {
    proceedToStep(currentStep + 1);
  }
});
```

`cleanUp()` 里的 `ruleController?.abort();` 负责在关闭或结束时撤掉当前步骤的监听。每步共用同一个 `stepButton`，旧监听要在切步前撤掉，否则操作上一组控件也可能改写当前按钮。`stepButtonEnable` 继续决定本步是否显示按钮，规则决定显示出来的按钮何时可点。

## 4. 一步需要多个条件时

当三个单选组属于同一步时，把 `step.selector` 设为包住三组的共同容器，在该步的 `rule` 中使用 `and`。下面的 `color`、`font` 和 `print` 分别代表三组真实的 `name`。

```ts
const selectionRule: StepRule = {
  type: 'and',
  rules: [
    { type: 'radio', name: 'color' },
    { type: 'radio', name: 'font' },
    { type: 'radio', name: 'print' },
  ],
};
```

另一个例子要求**点过预览，并且勾选确认或输入正确编号**。三个控件放在同一个表单里。

```html
<form id="check-form">
  <button type="button" id="preview"><span>预览</span></button>
  <label><input type="checkbox" id="approved">已确认</label>
  <input type="text" id="code" aria-label="编号">
</form>
```

```ts
const formRule: StepRule = {
  type: 'and',
  rules: [
    { type: 'click', selector: '#preview' },
    {
      type: 'or',
      rules: [
        { type: 'checked', selector: '#approved', checked: true },
        { type: 'input', selector: '#code', pattern: /^OK-[0-9]{2}$/ },
      ],
    },
  ],
};
```

在 `tips.ts` 的 `const tips` 前定义 `formRule`，然后在这一步填 `selector: '#check-form'` 和 `rule: formRule`。单项条件的 `selector` 在本步范围内查找控件。省略时使用步骤目标本身。配置 `and` 或 `or` 时至少写一项子规则。

点预览后，编号仍为空、确认框仍未勾选，按钮应当还是灰色。此时输入 `OK-12`，按钮应当变蓝。勾选确认后删掉编号，按钮仍为蓝色。再取消勾选，按钮立即变灰。这四个操作能同时验证点击记忆、正则、AND 和 OR。

## 5. 事件怎样更新同一个按钮

1. **进入步骤**时先检查页面已有的值。已选的有效选项、已经填好的文本都能立即生效。没有 `rule` 的说明页直接放行。
2. **点击**时先记下本次命中的所有点击条件。点到按钮内部的文字或图标也算。先记录、再用 `every` 或 `some` 汇总，用户可以按任意顺序操作。例如先点预览时，即使同一个 AND 的第一项仍为假，这次点击也会被记住。
3. **输入或切换选择**时，在捕获阶段接收 `input` 和 `change`，按当前的 `.value`、`.checked` 和 `:checked` 更新按钮。这样即使控件拦住事件冒泡，输入和键盘换选仍能生效。页面在点击处理中联动填写字段、调用 `preventDefault()` 撤销勾选，或者重置表单时，还会在本次事件处理结束后复核最终值。
4. **换步或关闭**时，`abort()` 会移除旧监听并取消尚未执行的复核。每个新步骤从自己的点击记录开始。点击目标只更新「次へ」，点击「次へ」才执行 `proceedToStep`。

回归时可以直接观察三个动作。

- 本组停在空值项时，选择另一个表单中的同名选项，本步应保持禁用。
- 三组都选好后重置表单。默认项恢复为空值时，按钮应自动变灰，点击「次へ」应停在当前步骤。
- 点过目标后缩放窗口，按钮应继续可用。切到一个新的点击步骤后，上一页还没执行的复核也不能点亮新按钮。
