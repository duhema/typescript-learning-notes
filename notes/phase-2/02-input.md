# 任务 2 · 文本匹配正则才允许继续

进入姓名输入步骤时，空输入框要让「次へ」保持禁用。用户输入匹配值，按钮当场启用，删掉内容又会禁用。下面用最多 10 个 UTF-16 码元且至少包含一个非空白字符作为示例格式。

## 1. 在 tips.ts 给文本框所在的步骤加一条 rule

找到提示用户输入文字的步骤。该步的 `selector` 指向页面上的 `<input type="text">`。在同一项里添加下面的属性，若已有 `rule` 就替换它。

```ts
rule: { type: 'input', pattern: /^(?=.*\S).{1,10}$/ },
```

`^` 和 `$` 把匹配范围限定为整个输入值，`(?=.*\S)` 要求至少一个非空白字符。若任务只接受指定文本，例如 `ABC`，把这一项的 `pattern` 改为 `/^ABC$/`。`maxlength="10"` 负责限制手动输入长度。

## 2. 在 step-rule.ts 读取当前输入值

打开 `bindStepRule` 里的 `matchesRule`。第一次添加表单分支时，把第二个参数 `_scope` 改名为 `scope`。在 `switch (item.type)` 的 `default:` 前插入下面这个 `case`。已经有同名分支时，直接核对它。

```ts
case 'input': {
  const input = findControl(scope, item.selector);
  return input instanceof HTMLInputElement && input.value.search(item.pattern) !== -1;
}
```

共用监听会在 `input` 事件上重算。这里读取 `.value`，所以粘贴、删除也能触发同样的判断。旧 `buttonValidation` 里的 `rule !== undefined` 只表示配置了规则，判断输入是否合格要看正则的匹配结果。

## 3. 在本步连续试四次

| 操作 | 「次へ」 |
| --- | --- |
| 清空输入框，再输入两个空格 | 两种情况下都禁用 |
| 粘贴 `山田` | 立即启用 |
| 全选后删除 | 重新禁用 |
| 输入 `1234567890` | 满足示例格式，启用 |

如果输入后必须移开焦点按钮才更新，检查共用事件列表里是否有 `input`。进入本步前已经填好的合法值，应在进入时就通过首次检查。[返回任务目录](../phase-2-rules.md)
