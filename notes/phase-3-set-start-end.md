# 第三阶段 · 限定启动页面、点击启动、结束后再次启动

页面上有一个「开始引导」按钮。用户在允许的页面点它，引导从第一步打开。点「閉じる」可以中途退出，最后一步点「終了」也能结束。结束后再点原来的启动按钮，会重新看到第一步。

| 阶段 | 在示例里搜 | 负责什么 |
| --- | --- | --- |
| セット（Set） | `setTutorial`、`isTutorialPage` | 登记启动入口，用 URL 规则决定哪些页面可以启动 |
| スタート（Start） | `onStartClick`、`startTutorial` | 认出指定按钮或按钮里的图标，创建这一轮的面板和监听 |
| エンド（End） | `endTutorial` | 结束本轮监听，移除本轮面板，恢复可启动状态 |

这篇用独立的公开示例讲三个阶段。示例的地址、按钮和两步文案都可以直接复制。接入自己的项目时，沿用自己的步骤表和原有选择器。[打开全部示例文件](../examples/phase-3/)

## 1. 在 tips.ts 写允许的页面和启动按钮

新建 `examples/phase-3/tips.ts`，复制全文。对应自己的工程时，在 `tips.ts` 搜步骤配置，把启动地址和启动按钮选择器放在步骤数组外面。这里的 `startSelector` 是整套引导的入口，每一步自己的 `selector` 仍指向该步目标。

```ts
// 公开示例页的配置。接入自己的项目时，在自己的 tips.ts 填实际地址和启动选择器。
export const tutorialTips = {
  pageUrl: 'http://localhost:8000/index.html',
  startSelector: '[data-demo-tutorial-start]',
  panelLabel: '操作引导',
  messages: ['第一步：认识工具栏。', '第二步：确认设置后，点「終了」。'],
  next: '次へ',
  finish: '終了',
  close: '閉じる',
};
```

以 `http://localhost:8000/index.html?from=help#top` 为例，下表列出各部分的值。

| URL 的部分 | 本例的值 | 作用 |
| --- | --- | --- |
| `hostname` | `localhost` | 主机名，不含端口 |
| `host` | `localhost:8000` | 主机名和端口 |
| `origin` | `http://localhost:8000` | 协议、主机和端口共同确定来源 |
| `pathname` | `/index.html` | 来源内的页面路径 |
| `search`、`hash` | `?from=help`、`#top` | 查询参数与页内位置 |

本例要求 `origin` 和 `pathname` 都相等，所以带上查询参数或页内位置仍能启动。换成另一个主机、端口或路径就不能启动。即使服务器给 `/` 和 `/index.html` 返回相同的 HTML，它们也是两个不同的路径。正式项目在自己的配置中填写实际允许的地址。

## 2. 在 step-progress.ts 实现 Set、Start、End

新建示例的 `examples/phase-3/step-progress.ts`，整块复制。每个函数可以按上表的名字搜索。这个文件与 `tips.ts` 同目录，浏览器加载编译后的 JavaScript，所以导入写作 `./tips.js`。

```ts
import { tutorialTips } from './tips.js';

// 只在引导运行期间有值。面板和监听都属于这一轮。
let current: { panel: HTMLElement; events: AbortController } | undefined;

export function isTutorialPage(href: string): boolean {
  const page = new URL(href);
  const allowed = new URL(tutorialTips.pageUrl);
  return page.origin === allowed.origin && page.pathname === allowed.pathname;
}

// Set 只在允许的页面登记启动入口，返回的函数供宿主卸载整项功能时调用。
export function setTutorial(): () => void {
  if (isTutorialPage(window.location.href)) {
    document.addEventListener('click', onStartClick);
  }
  return () => {
    document.removeEventListener('click', onStartClick);
    endTutorial();
  };
}

function onStartClick(event: MouseEvent): void {
  const element = event.target;
  if (!(element instanceof Element) || !element.closest(tutorialTips.startSelector)) return;
  if (current || !isTutorialPage(window.location.href)) return;
  startTutorial();
}

// Start 创建本轮的面板，步骤编号从头开始。
function startTutorial(): void {
  const panel = document.createElement('section');
  panel.dataset.demoTutorialPanel = '';
  panel.setAttribute('aria-label', tutorialTips.panelLabel);
  const events = new AbortController();
  current = { panel, events };

  const message = document.createElement('p');
  const next = document.createElement('button');
  const close = document.createElement('button');
  next.type = 'button';
  close.type = 'button';
  close.textContent = tutorialTips.close;
  let index = 0;
  const last = tutorialTips.messages.length - 1;

  function showStep(): void {
    message.textContent = tutorialTips.messages[index];
    next.textContent = index === last ? tutorialTips.finish : tutorialTips.next;
  }

  next.addEventListener('click', () => {
    if (index === last) {
      endTutorial();
      return;
    }
    index++;
    showStep();
  }, { signal: events.signal });
  close.addEventListener('click', endTutorial, { signal: events.signal });

  showStep();
  panel.append(message, next, close);
  document.body.append(panel);
}

// 「終了」和「閉じる」共用 End。清掉本轮，页面上的启动按钮可以再次使用。
export function endTutorial(): void {
  if (!current) return;
  current.events.abort();
  current.panel.remove();
  current = undefined;
}
```

**什么时候查 URL。** `setTutorial()` 在允许的页面登记入口。真正点击时再查一次，这样同一个标签页如果已经切换了路径，旧入口也不会误启动。单页应用从别的路径首次进入允许页面时，可以在该路由挂载时调用 `setTutorial()`。

**点击时怎么走。** `closest(tutorialTips.startSelector)` 从实际点击的位置往上找。用户点在按钮里的文字或图标上，也能找到启动按钮。随后用当时的 `window.location.href` 判定页面。若引导已经打开，`current` 有值，连点也只会有一轮。

**为什么结束后还能启动。** 启动入口跟着页面，这一轮的「次へ」和「閉じる」按钮跟着面板。`endTutorial()` 调用这一轮的 `abort()`，两个按钮监听一起解除。随后移除自己创建的面板，并把 `current` 清空。下一次启动重新创建控制器和局部的 `index = 0`。宿主彻底卸载整项功能时才调用 `setTutorial()` 返回的函数，它还会移除页面上的启动监听。

**第三方脚本与宿主页面如何共存。** 示例用 `addEventListener` 追加监听，页面原有的点击处理仍能执行。两个引导按钮都使用 `type="button"`，不会误提交宿主表单。结束时通过自己保存的 `panel` 引用移除节点，宿主的按钮、正文和事件处理都能继续工作。

## 3. 放入页面，实际操作一次

新建同目录的 `index.html`，复制全文。页面用 `type="module"` 加载入口，执行一次 `setTutorial()` 登记启动按钮。页面上的「保存设置」属于宿主，用它可以检查引导运行前、运行中和结束后的页面行为。

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>第三阶段 · 操作引导</title>
</head>
<body>
  <h1>设置页面</h1>
  <button type="button" data-demo-tutorial-start><span>开始引导</span></button>
  <button type="button" id="save">保存设置</button>
  <p id="status" role="status"></p>

  <script type="module">
    import { setTutorial } from './step-progress.js';
    setTutorial();

    // 这是宿主页面自己的按钮。引导打开、关闭以后，它都可以照常工作。
    document.getElementById('save').addEventListener('click', () => {
      document.getElementById('status').textContent = '已保存';
    });
  </script>
</body>
</html>
```

在仓库根目录打开终端并执行下面三行。第一行进入示例目录，第二行用 TypeScript 编译这两个文件，第三行启动本机静态服务器。命令里的端口与 `tips.ts` 一致。命令使用 Node.js 和 Python，Python 命令名为 `python3` 的环境在第三行使用 `python3`。

```sh
cd examples/phase-3
npx --yes --package typescript@5.9.3 tsc --strict --target ES2020 --module ES2020 tips.ts step-progress.ts
python -m http.server 8000 --bind 127.0.0.1
```

打开 `http://localhost:8000/index.html`，按下面的操作验收。

| 实际操作 | 应看到什么 |
| --- | --- |
| 先点「保存设置」，再点「开始引导」里的文字 | 先显示「已保存」，随后出现第一步。只有指定入口启动引导 |
| 引导开着时再点启动按钮，然后点「次へ」 | 始终只有一个面板，点一次「次へ」显示第二步 |
| 在第二步点「終了」，再点启动按钮 | 面板消失，重开显示第一步 |
| 在第一步点「閉じる」，再重开 | 提前退出也能重开，按钮每次只响应一次 |
| 用 `http://localhost:8000/` 或 `http://127.0.0.1:8000/index.html` 打开同一份 HTML，再点启动按钮 | 路径或主机不同，引导不启动。「保存设置」仍能用 |

## 4. 对照现有 index.ts

**启动入口。** 在自己的 `tips.ts` 中保留原来的步骤表，另外导出第 1 节的 `tutorialTips` 配置，其中 `pageUrl` 和 `startSelector` 填自己的值。在 `step-progress.ts` 复制第 2 节的 `isTutorialPage` 及它用到的配置导入。在 `index.ts` 把 `isTutorialPage` 和 `tutorialTips` 分别并入来自这两个文件的现有导入。

若旧版在 `initialize` 里直接执行 `start(tips.steps);`，在**能访问这个原调用的同一作用域内**，用下面整段替换那一行。这段只登记一次。引导画面仍由项目自己的 `start` 创建。

```ts
let tutorialOpen = false;

function launchFromPage(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Element) || !target.closest(tutorialTips.startSelector)) return;
  if (tutorialOpen || !isTutorialPage(window.location.href)) return;
  tutorialOpen = true;
  start(tips.steps); // 原来的启动调用放在这里。
}

if (isTutorialPage(window.location.href)) {
  document.addEventListener('click', launchFromPage);
}
```

**步内条件。** 进入引导后继续由原来的 `proceedToStep` 调 `bindProgress(step)`。例如第 4 步点预览就前进，第 5 步输入达标后等「次へ」。整套引导的启动按钮与这两个步内操作各有自己的监听。

**关闭和完成。** 在同一作用域下找到已有的 `const cleanUp =`。让关闭按钮和最后一步的完成路径都调用它。在原有 `box.remove();` 后增加 `tutorialOpen = false;`，它必须与上面启动入口读取的是同一个变量。下面是已有窗口监听沿用手动移除方式时的清理顺序。项目原有的其他清理仍放在这个函数里。

```ts
ruleController?.abort(); // 结束当前步骤验证的监听。
window.removeEventListener('resize', handleResize);
window.removeEventListener('scroll', handleScroll, true); // 与注册时的捕获参数一致。
box.remove();
tutorialOpen = false;
```

页面会继续使用 `launchFromPage` 接收下一次启动。宿主卸载整项功能时，再调用 `document.removeEventListener('click', launchFromPage)`，并结束仍在运行的一轮。
