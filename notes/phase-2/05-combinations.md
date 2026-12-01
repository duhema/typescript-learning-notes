# 任务 5 · 只在同一步明确需要时组合 AND 或 OR

假设某个确认步骤有两项要求，A 是勾选确认，B 是编号匹配 `OK-` 加两位数字。下面用同一组控件演示「两项都要」和「任选一项」。颜色、字体、印刷方式的三个独立步骤继续各用自己的单条规则。

若已经接好了带 `and`、`or` 和点击遍历的完整模块，可以从第 3 小节直接改步骤配置。

## 1. 在 step-rule.ts 增加两条判断

在 `matchesRule` 的 `switch (item.type)` 中加下面四行。`every()` 要求每个子条件都为真，`some()` 只要求其中一个为真。递归调用同一个 `matchesRule`，因此子条件也可以是一个组合。

```ts
case 'and':
  return item.rules.every((child) => matchesRule(child, scope));
case 'or':
  return item.rules.some((child) => matchesRule(child, scope));
```

如果第二个参数还叫 `_scope`，改为 `scope`。写齐 `click`、`input`、`radio`、`checked`、`and`、`or` 后，删除任务 1 为未实现规则留下的 `default: return false;`，六种配置现在都已有明确的分支。

## 2. 让组合记住每一个已发生的点击

找到任务 1 的 `rememberClick`。在最前面的 `if (item.type !== 'click') return;` **之前**插入这四行。如果已有遍历 `item.rules` 的分支，可以直接做第 3 小节。

```ts
if ('rules' in item) {
  item.rules.forEach((child) => rememberClick(child, scope, path));
  return;
}
```

例如先点预览、后填编号。第一次操作时，AND 的文本条件还是假，`every()` 可能提前返回。把点击记录和真假判断分开，即使点击排在子条件列表的后面，也能记住用户已经做过的操作。

## 3. 在 tips.ts 只改要求组合的那一步

假设该步的共同容器和控件如下。实际接入时，把示例的 ID 换成页面上的选择器。控件已有时直接使用。

```html
<form id="check-form">
  <label><input id="approved" type="checkbox">确认</label>
  <label>编号 <input id="code" type="text"></label>
  <button id="preview" type="button">预览</button>
</form>
```

在 `const tips = ...` 上方定义两条单项条件。`StepRule` 已在准备篇导入。

```ts
const approved = { type: 'checked', selector: '#approved', checked: true } satisfies StepRule;
const validCode = { type: 'input', selector: '#code', pattern: /^OK-[0-9]{2}$/ } satisfies StepRule;
```

若本步文案是「请勾选确认，**并且**输入有效编号」，就在这个步骤对象里填下面两行。`selector` 覆盖参与判断的控件，子规则中的选择器在它里面查找。

```ts
selector: '#check-form',
rule: { type: 'and', rules: [approved, validCode] },
```

若文案是「请勾选确认，**或者**输入有效编号」，只把这一项的 `type: 'and'` 改成 `type: 'or'`。组合至少写两条子规则，单条件直接写在本步的 `rule` 上。

## 4. 用四种状态检查按钮

| A 已勾选 | B 编号匹配 | 配 AND | 配 OR |
| --- | --- | --- | --- |
| 否 | 否 | 禁用 | 禁用 |
| 是 | 否 | 禁用 | 启用 |
| 否 | 是 | 禁用 | 启用 |
| 是 | 是 | 启用 | 启用 |

先勾选，再输入 `OK-12`，再取消勾选，最后清空编号。依次观察四次变化。`OK-1x` 应视作编号不匹配。

如果还有「先前在本步点过预览」这一项要求，方括号里的条件仍然可以组合。用下面的 `rule` 替换同一步原来的 `rule`，就得到 **点过预览 AND（勾选确认 OR 编号匹配）**。

```ts
rule: {
  type: 'and',
  rules: [
    { type: 'click', selector: '#preview' },
    { type: 'or', rules: [approved, validCode] },
  ],
},
```

只点预览时，按钮应保持禁用。随后勾选确认或输入 `OK-12`，按钮应启用。取消勾选并清空编号后，它应再度禁用。切到下一步后，这次预览点击也随之结束。[返回任务目录](../phase-2-rules.md)
