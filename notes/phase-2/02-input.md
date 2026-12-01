# 任务 2 · 第 5 步文本合格后，按「次へ」进入第 6 步

第 5 步里，输入框内容合格时，「次へ」变为可点。用户点击「次へ」，才进入第 6 步。等待点击期间如果把内容改成无效，按钮要重新禁用。

## 1. 在 `tips.ts` 只改第 5 步

先完成点击篇里的 `Steps` 类型、`bindProgress` 和「次へ」点击入口。找到 `tips.steps` 数组中的 `id: 5`。删掉这一项原有的 `stepButtonEnable` 和 `rule`，写入下面两行。输入框已经由这一项原本的 `selector` 指定。[查看公共接入步骤](01-click.md#3-在-tipsts-接入新类型只迁移第-4-步)

```ts
rule: { type: 'input', pattern: /^(?=.*\S).{1,10}$/ },
advanceOn: 'nextButton',
```

这里用「1～10 个 UTF-16 编码单元，至少含一个非空白字符」做示例，与截图的单行输入框 `maxlength="10"` 对齐。普通汉字通常占一个单位，部分 emoji 占两个。`^`、`$` 约束整个输入，`(?=.*\S)` 排除纯空白。`maxlength` 只限制长度，启用按钮仍要读输入框当前的 `value`。如果业务另有格式要求，只改 `pattern`。

## 2. 在 `step-progress.ts` 让输入规则读取实时值

如果点击篇已经采用整份配套文件，这一节可直接对照。若是分篇手写，在 `StepRule` 的 `click` 后面加一项。

```ts
  | { type: 'input'; target?: string; pattern: RegExp }
```

在 `compile()` 的 `switch (item.type)` 里，把配套文件的 `case 'input'` 整段插在 `case 'click'` 后面。这个分支只处理 `HTMLInputElement`。你截图中真正接受文字的是 `type="text"` 的那个输入框。[输入分支，第 61–88 行](../../examples/step-progress.ts#L61-L88)

分支的末尾返回下面的读取函数。每次调用都取当前控件、当前 `value`。因此有效后清空、通过脚本修改值再点击，都能按当时的内容重新判断。

```ts
return () => {
  const input = control();
  return input instanceof HTMLInputElement && input !== composing
    && input.value.search(item.pattern) !== -1;
};
```

| 发生什么 | 如何更新 |
| --- | --- |
| 进入本步 | 先读一次已有的值。已预填且合格时按钮立即可点，停留在第 5 步。 |
| 打字、粘贴、删除 | 目标输入框的 `input` 事件触发复查。有效就启用按钮，无效就禁用。 |
| 日文或中文输入法正在组字 | `compositionstart` 到 `compositionend` 之间暂缓放行，结束后按已确认的文字复查。 |
| 表单恢复默认值 | `reset` 后在浏览器完成重置时再读一次。 |

## 3. 对照「次へ」的两个入口

`bindProgress` 看到本步的 `advanceOn` 是 `'nextButton'`，把规则结果交给 `setNextEnabled(matched)`。输入监听里只报告真假。点击篇已经接好了这层，本步不需要再注册一个按钮监听。[查看步骤绑定](01-click.md#5-每次切换步骤只给新步骤绑定一次规则)

用户真正按「次へ」时，现有监听再调用 `readCurrentRule()`。仍然合格才执行 `proceedToStep(currentStep + 1)`。例如页面脚本在按钮变亮后把值清空，即使它没派发 `input` 事件，这次点击也会被拦下。

## 4. 在第 5 步逐项验收

| 操作 | 「次へ」 | 所在步骤 |
| --- | --- | --- |
| 用空值进入，或输入三个空格 | 禁用 | 第 5 步 |
| 粘贴 `山田` | 启用 | 第 5 步 |
| 删除全部文本 | 再次禁用 | 第 5 步 |
| 重新输入 `山田`，先不点按钮 | 启用 | 第 5 步 |
| 点击已经启用的「次へ」 | 按第 6 步自己的配置刷新 | 第 6 步 |

再用已有合格值进入第 5 步一次。按钮可以立即启用，页面应一直停在第 5 步，直到你点击它。第 6 步开始后修改之前的输入框，第 6 步的按钮继续服从第 6 步自己的规则。
