# 任务 1 · 点过本步的目标才启用「次へ」

例如步骤提示用户点「预览」。进入步骤时按钮要灰，点预览里的图标也应算作点过预览。此时仍停在本步，由用户点击亮起的「次へ」继续。

已经按上一版教程接好完整模块的读者，可以从第 2 小节开始配置。下面两个片段用于从准备篇搭起规则模块。

## 1. 在 step-rule.ts 记住点过的目标

找到 `bindStepRule` 中的 `const clicked = new Set<StepRule>();`。在它和 `const getScope` 之间加入下面的 `rememberClick`。`path` 来自共用监听里的 `event.composedPath()`，其中包含被点中的子元素及其祖先。只有配置的目标出现在这条路径里，才把这条规则记入 `clicked`。

```ts
const rememberClick = (item: StepRule, scope: Element | null, path: EventTarget[]): void => {
  if (item.type !== 'click') return;
  const control = findControl(scope, item.selector);
  if (control !== null && path.includes(control)) {
    clicked.add(item);
  }
};
```

紧跟 `rememberClick` 加上 `matchesRule`。目前实现了点击，其余类型暂时返回 `false`，这样还没写好的规则会让按钮保持禁用。第二个参数 `_scope` 留给表单任务。

```ts
const matchesRule = (item: StepRule, _scope: Element | null): boolean => {
  switch (item.type) {
    case 'click':
      return clicked.has(item);
    default:
      return false;
  }
};
```

每次进入步骤都会重新调用 `bindStepRule`，所以每一步都有一个新的 `Set`。窗口缩放时只重画提示框，已经发生的本步点击仍然有效。

## 2. 在 tips.ts 修改需要点击的步骤

找到这个步骤的 `selector`，确认它指向提示文字要求点击的元素。只改这一项的 `rule` 属性。原来的 `rule: 'click' as const,` 改成下面一行。

```ts
rule: { type: 'click' },
```

如果接连两步分别要求点击两个目标，就在这两项各写一条 `click`，各用该项原有的 `selector`。每步只要求点一个目标。

## 3. 打开页面验收

1. 通过前面的说明页。进入第一个点击步骤后，点目标之外的地方，「次へ」应保持禁用。
2. 点目标里的文字或图标。「次へ」应启用。缩放一下窗口，仍应可点。
3. 点击「次へ」进入第二个点击步骤。再点旧目标，按钮应保持禁用。点这一步自己的目标后才会启用。

如果第一下就自动跳步，检查目标元素的点击回调。它只负责满足条件，`proceedToStep(currentStep + 1)` 应由「次へ」的监听调用。[返回任务目录](../phase-2-rules.md)
