# 第 2 阶段 · 给每一步配置「次へ」的启用条件

用户在颜色步骤选了蓝色，就可以点「次へ」。进入字体步骤时，如果字体仍是默认的空值项，按钮就变回禁用。如果已经选过有效字体，按钮一进入这一步就可用。每一步都从自己的 `rule` 得出一个布尔值。

## 1. 在步骤上表达条件

`tips.ts` 的 `steps` 数组决定引导顺序。数组里的每个步骤只有一个可选的 `rule` 字段。先问「在**这一步**，用户要做到什么才能继续？」再选相应写法。

| 这一步的要求 | 步骤配置 |
| --- | --- |
| 阅读说明即可继续 | 省略 `rule` |
| 本步点过目标元素一次 | `rule: { type: 'click' }` |
| 指定的复选框或单选按钮必须勾选 | `rule: { type: 'checked', checked: true }`，要求未勾选时写 `false` |
| 本组任意一个有值的单选项被选中 | `rule: { type: 'radio', name: 'color' }`，`name` 取自这一组的 HTML |
| 文本符合指定格式 | `rule: { type: 'input', pattern: /^ABC$/ }`，这里仅接受 `ABC` |
| 本步明确要求多个条件全部满足 | `rule: { type: 'and', rules: [条件A, 条件B] }` |
| 本步明确要求多个条件至少满足一个 | `rule: { type: 'or', rules: [条件A, 条件B] }` |

`type` 决定这条规则还需要哪些字段，例如 `radio` 需要 `name`，`input` 需要 `pattern`。`and` 和 `or` 接受两条或更多子规则。单条件直接写在 `rule` 上，只有组合规则才有 `rules` 数组。

## 2. 把单选组接到 tips.ts

把 `step-rule.ts` 放到与 `tips.ts`、`index.ts` 相同的目录。这个文件导出配置类型 `StepRule` 和绑定函数 `bindStepRule`。[完整 TypeScript 实现](../examples/step-rule.ts)

将 `index.ts` 原有的 `Steps` 类型移到 `tips.ts` 顶部。显示相关字段沿用现有命名，`rule` 改用统一的规则类型。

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

以颜色步骤为例。用户选的是同一组里的一项，因此步骤目标指向整组，规则里的 `name` 对应组内单选框的 `name`。

```html
<fieldset id="color-options">
  <legend>颜色</legend>
  <label><input type="radio" name="color" value="" checked>未选择</label>
  <label><input type="radio" name="color" value="red">红色</label>
  <label><input type="radio" name="color" value="blue">蓝色</label>
</fieldset>
```

下面展开颜色这一项，展示它在 `tips.steps` 中的位置。接入现有项目时，在原数组的对应步骤填写 `rule`，并在整个数组末尾加上 `satisfies Steps[]`。这样写错规则名、遗漏正则或只给组合规则一项时，编辑器就能指出错误。[TypeScript 对 satisfies 的说明](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator)

```ts
const tips = {
  button: { closeButton: '❌', stepButton: '次へ', overButton: '終了' },
  steps: [
    {
      id: 6,
      title: '颜色',
      message: '请选择一种颜色。',
      selector: '#color-options',
      maskEnable: true,
      spotlightEnable: true,
      stepButtonEnable: true,
      rule: { type: 'radio', name: 'color' },
    },
  ] satisfies Steps[],
};

export default tips;
```

字体和印刷方式是另外两步。假设 HTML 的组名分别叫 `font` 和 `print`，就在字体步写 `rule: { type: 'radio', name: 'font' }`，在印刷步写 `rule: { type: 'radio', name: 'print' }`。两步的 `selector` 分别指向各自的组容器。原配置中 `radioSelector` 如果存的就是组名，把该值填入对应步骤的 `name` 即可。

**为什么原来的单选校验进不了分支？** `querySelectorAll()` 返回节点列表，列表的 `instanceof HTMLInputElement` 是 `false`。本例只需要已选的那一项。实现用 `:checked` 找到它，再判断 `selected.value !== ''`。默认空值项即使带有 `checked` 也不能放行。验证指定控件的真或假时，读取它当前的 `.checked`，HTML 上的 `checked` 属性描述初始状态。[HTML 标准中的 checked](https://html.spec.whatwg.org/multipage/input.html#attr-input-checked)

文本框也是独立的一步。把该步的 `selector` 指向文本框，并按需求填写正则。例如，`rule: { type: 'input', pattern: /^(?=.*\S).{1,10}$/ }` 要求至少一个非空白字符，长度为 1～10 个 UTF-16 码元，与文本框 `maxlength="10"` 的计数单位一致。这个非空白要求是示例选择，可以换成业务指定的格式。

## 3. 为同一步配置 AND 或 OR

假设一个确认步骤里有两个控件，A 表示「已勾选确认」，B 表示「编号符合 `OK-` 加两位数字」。这一步的 `selector` 填 `'#check-form'`，覆盖参与判断的控件。每条子规则用自己的 `selector` 找到表单内的目标。点击、勾选、输入规则省略子选择器时，直接使用步骤目标本身。

```html
<form id="check-form">
  <label><input type="checkbox" id="approved">已确认</label>
  <label>编号 <input type="text" id="code"></label>
  <button type="button" id="preview"><span>预览</span></button>
</form>
```

在 `tips.ts` 的 `const tips` 前定义用到的规则。下面用同一对控件演示两种需求，在该步骤填写 `rule: both` 或 `rule: either`。

```ts
const approved = { type: 'checked', selector: '#approved', checked: true } satisfies StepRule;
const validCode = { type: 'input', selector: '#code', pattern: /^OK-[0-9]{2}$/ } satisfies StepRule;

const both = { type: 'and', rules: [approved, validCode] } satisfies StepRule;
const either = { type: 'or', rules: [approved, validCode] } satisfies StepRule;
```

| 已确认（A） | 编号匹配（B） | `both`（A AND B） | `either`（A OR B） |
| --- | --- | --- | --- |
| 否 | 否 | 禁用 | 禁用 |
| 是 | 否 | 禁用 | 启用 |
| 否 | 是 | 禁用 | 启用 |
| 是 | 是 | 启用 | 启用 |

例如确实要求 A、B **同时成立**时，可以把下面的 `confirmationStep` 作为 `tips.steps` 的一项。需求改成二选一时，把这一项改为 `rule: either`，并把提示语改成「请勾选确认或输入有效编号」。

```ts
const confirmationStep = {
  id: 10,
  title: '确认',
  message: '请勾选确认，并输入形如 OK-12 的编号。',
  selector: '#check-form',
  maskEnable: true,
  spotlightEnable: true,
  stepButtonEnable: true,
  rule: both,
} satisfies Steps;
```

如果同一步明确要求「点过预览，并且 A、B 至少满足一个」，把 `either` 作为 `and` 的第二个子条件，在该步填写 `rule: previewRule`。内层对象就对应表达式 `点击预览 AND (A OR B)` 的括号。

```ts
const previewRule = {
  type: 'and',
  rules: [
    { type: 'click', selector: '#preview' },
    either,
  ],
} satisfies StepRule;
```

在这个例子里，先点预览，按钮仍禁用。输入 `OK-12` 后启用。勾选确认，再清空编号，按钮仍启用。最后取消勾选，按钮重新禁用。同一步的点击会记住，勾选和输入始终读取当前值。

## 4. 在 index.ts 切换当前规则

文件顶部引入现有的步骤配置和新的绑定函数。

```ts
import tips, { type Steps } from './tips';
import { bindStepRule } from './step-rule';
```

在 `start` 里使用已有的 `let ruleController: AbortController | undefined;`。用下面的函数替换原来的整个 `buttonValidation`，同时移除旧函数里直接修改 `stepButton.disabled`、背景色及绑定 `change` 的代码。

```ts
const buttonValidation = (step: Steps): void => {
  ruleController?.abort();
  ruleController = new AbortController();
  bindStepRule(step.rule, step.selector, stepButton, ruleController.signal);
};
```

在 `proceedToStep(index)` 中，紧接 `currentStep = index;` 调用 `buttonValidation(step);`。这里先移除上一步的监听，再启用本步的监听，立即用已有的表单值计算一次。每次绑定都会创建本步独有的点击记录。`handleResize` 只需重绘遮罩和气泡，避免缩放时清空已经发生的点击。

把原来的「次へ」点击监听替换为下面这一份。操作目标只改变按钮状态，按下已启用的「次へ」才进入下一步。

```ts
stepButton.addEventListener('click', () => {
  if (!stepButton.disabled) {
    proceedToStep(currentStep + 1);
  }
});
```

`bindStepRule` 在事件捕获阶段接收页面操作，把结果写入原生 `button.disabled`，同时更新按钮颜色。`stepButtonEnable` 仍决定本步是否显示按钮。

- 收到 `click` 时，先根据事件经过的元素记录命中的点击条件。点中按钮里的文字或图标也算。然后 `and` 用 `every()` 判断是否全部满足，`or` 用 `some()` 判断是否至少满足一项。先记录再汇总，能保留其他条件仍为假时发生的点击。
- 收到 `input` 或 `change` 时，从控件读取当前值再判断。对于表单重置、页面取消勾选等操作，还会在本次事件处理结束后复核浏览器最终保留的值。
- 用户关闭或完成引导时，`cleanUp()` 里的 `ruleController?.abort();` 移除监听并取消待执行的检查。

## 5. 在页面上验收

| 在页面上这样操作 | 应看到的结果 |
| --- | --- |
| 颜色组选红色，再换蓝色，最后换回空值项 | 先启用，换蓝色仍启用，换回空值即禁用 |
| 颜色有效，字体为空，进入字体步，再改颜色 | 字体步保持禁用。选中有效字体后启用，即使印刷方式仍为空 |
| 先选好字体，再从颜色步进入字体步 | 进入时即可继续。进到仍为空的印刷步后重新禁用 |
| 文本步先填入匹配值，再删掉 | 输入时启用，清空时禁用 |
| 连续两个点击步骤，在第一步提前点第二步的目标 | 进入第二步时仍禁用。在第二步点它才启用 |
| 在组合步骤切换确认框、输入或清空编号 | 按第 3 节真值表逐行变化。只调整这一步配置的 `and` 或 `or` 就能切换两种要求 |
