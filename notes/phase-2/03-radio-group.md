# 任务 3 · 颜色、字体、印刷方式各选一项

这三个步骤分别有一组 radio。颜色步只要求颜色有值，字体步只要求字体有值，印刷步同理。组内任选一个有效选项即可。

## 1. 在 HTML 里认准组名和空值项

看同组两个选项。下面是简化的颜色组，实际接入时读取自己页面上的 `name`。

```html
<input type="radio" name="color" value="" checked>
<input type="radio" name="color" value="blue">
```

第一项虽然已勾选，值仍是空字符串。按这次任务的约定，真正可选的选项都有非空 `value`。因此要同时确认「当前选中哪一项」和「该项是否有值」。

## 2. 分别改 tips.ts 的三个步骤

逐个找到颜色、字体、印刷的步骤，让各自的 `step.selector` 指向包住该组所有选项的容器。把原 `rule.radioSelector` 引号中的组名原样移到 `name`。如果以前还没配组名，就从 HTML 复制。`name` 填字段名本身。

| 改哪一步 | 这一步的 `rule` 属性（组名为示例） |
| --- | --- |
| 颜色 | `rule: { type: 'radio', name: 'color' },` |
| 字体 | `rule: { type: 'radio', name: 'font' },` |
| 印刷方式 | `rule: { type: 'radio', name: 'print' },` |

## 3. 在 step-rule.ts 增加组校验

在 `matchesRule` 的 `switch` 里、`default:` 前加这个 `case`。已有 `case 'radio'` 时，核对下面这段即可。如果这是你添加的第一个表单分支，先把 `matchesRule` 的第二个参数 `_scope` 改成 `scope`。

```ts
case 'radio': {
  const selector = `input[type="radio"][name="${CSS.escape(item.name)}"]:checked`;
  const selected = findControl(scope, selector);
  return selected instanceof HTMLInputElement && selected.value !== '';
}
```

原来的 `querySelectorAll()` 会返回节点列表，随后用 `instanceof HTMLInputElement` 判断整个列表会得到 `false`。这里通过 `:checked` 只取本组当前选中的一个元素。没有选项被选中时，`selected` 是 `null`，这条规则同样返回 `false`。

## 4. 连续验收这三步

1. 进入颜色步，默认空值应禁用。选一种颜色，应启用。换另一种有效颜色，应继续启用。切回默认项，应重新禁用。
2. 再选一种颜色，点击「次へ」。此时字体为空，即使颜色有效，字体步也应禁用。选一种字体后，应能进入印刷步。
3. 让印刷组保持默认值，按钮应禁用。用键盘方向键换到有效选项，应启用。如果进入某一步前其本组已有有效选择，进入时就应可继续。

如果选了仍是灰色，先核对 `name` 是否与 HTML 完全一致，再核对步骤 `selector` 是否覆盖整组。只指向默认空值 input 的选择器无法找到它旁边的有效选项。[返回任务目录](../phase-2-rules.md)
