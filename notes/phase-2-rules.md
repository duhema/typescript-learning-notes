# 第 2 阶段 · 点击与表单规则

| 教程 | 如何操作 | 何时前进 |
| --- | --- | --- |
| [任务 1 · 第 4 步点击与项目接入](phase-2/01-click.md) | 点击本步目标或其子元素 | 页面执行点击后自动进入第 5 步 |
| [任务 2 · 文本、单选与复选](phase-2/02-input.md) | 第 5 步输入任一非空白字符（`/\S/`），第 6～8 步各选本组有效项 | 条件满足时启用「次へ」，点击后才前进 |

- 输入篇第 4 节单独讲复选框的勾选状态，第 6.2 节验证勾选和取消。
- 输入篇第 5 节单独讲 AND／OR 组合，第 6.3 节用「预览」按钮和「确认」复选框演示两种组合的四种结果。

两篇正文都包含本课要用的方法和接入位置。框中的练习可以在独立草稿中完成。

## 文件分工

| 文件 | 放在这里的内容 |
| --- | --- |
| `tips.ts` | 步骤和规则的类型、每步的文案和选择器、`advanceOn`、正则、`maskEnable`、按钮颜色以及气泡的尺寸和并列顺序。[看配置示例](../examples/tips.ts) |
| `step-progress.ts` | 读取配置，执行点击和输入校验、切步、气泡定位、遮罩更新、注册和清理监听。`currentStep`、`currentBubble` 等本次引导的状态放在 `start` 里。[看方法示例](../examples/step-progress.ts) |
| `index.ts` | 在页面原来的启动时机调用 `initialize`。 |

仓库的方法示例提供可复用的规则判断和定位代码。项目专有的 `initialize`、`start` 及遮罩方法来自你原有的引导实现。

**从上一版迁移**

1. 在项目现有的 `tips.ts` 里合并本课的类型和设定。示例数据只演示第 4、5 步，请沿用项目的完整步骤表、按钮文案和默认导出。
2. 如果 `initialize`、`start` 还在 `index.ts`，把这两段原有的**完整定义**及其依赖的界面方法移到 `step-progress.ts`，保持原本的嵌套层级。仅供这些方法使用的导入也一起移过去。保留文件里已经接好的 `bindStepEvents` 或气泡方法。给原来的 `const initialize =` 加上 `export`，保留它的参数和函数体。
3. 在 `index.ts` 中写 `import { initialize } from './step-progress';`，保留原来的启动调用和实参。把 DOM 监听随对应方法移走，每个监听只注册一次。

例如，要改“输入什么可以通过”，在 `tips.ts` 改该步的 `rule.pattern`。要改“输入后如何启用按钮”，在 `step-progress.ts` 改 `bindProgress`、`setNextEnabled`。滚动时的处理同样放在 `step-progress.ts` 的 `handleScroll` 里。[Bubble 四向定位与滚动监听](bubble-position-and-scroll.md)
