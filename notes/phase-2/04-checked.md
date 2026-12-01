# 任务 4 · 让一个控件的勾选状态等于指定值

这项任务适用于「勾选确认才能继续」或「取消勾选才能继续」。它比较一个指定 checkbox 或 radio 的 `.checked` 布尔值。整组选一个有效值的操作按任务 3 配置。[单选组笔记](03-radio-group.md)

## 1. 在 tips.ts 写出本步要求的状态

找到要检查的步骤。若控件本身就是步骤目标，`selector` 对应这个 input。假设示例页面的确认框是 `<input id="approved" type="checkbox">`，在步骤对象里写下面两个属性，已有 `selector` 时就修改原属性。

```ts
selector: '#approved',
rule: { type: 'checked', checked: true },
```

如果步骤高亮的是整块表单，保留表单的步骤选择器，并在规则里指定子控件，例如 `rule: { type: 'checked', selector: '#approved', checked: true }`。要求取消勾选时，只把 `checked` 改成 `false`。

## 2. 在 step-rule.ts 比较实时状态

在 `matchesRule` 的 `switch` 里、`default:` 前插入以下分支。已有 `case 'checked'` 时，核对这两行判断即可。若第二个参数还叫 `_scope`，把它改名为 `scope`。

```ts
case 'checked': {
  const input = findControl(scope, item.selector);
  return isCheckable(input) && input.checked === item.checked;
}
```

`isCheckable` 会验证当前元素确实是 checkbox 或 radio。即使要求 `checked: false`，找不到这个控件也应保持禁用。浏览器的 `.checked` 反映此刻的状态，HTML 标签中的 `checked` 属性指定初始状态。[HTML 对 checked 的定义](https://html.spec.whatwg.org/multipage/input.html#attr-input-checked)

## 3. 分别试 true 和 false

| 配置 | 控件未勾选 | 控件勾选 |
| --- | --- | --- |
| `checked: true` | 禁用 | 启用 |
| `checked: false` | 启用 | 禁用 |

先用 `true` 进入步骤，勾选再取消，观察按钮是否随两次操作变化。然后改为 `false` 并重新运行，再做一遍。共用监听已处理 `input` 和 `change`，每次都读相同目标的实时状态。验证结束后，选用本步文案实际要求的值。[返回任务目录](../phase-2-rules.md)
