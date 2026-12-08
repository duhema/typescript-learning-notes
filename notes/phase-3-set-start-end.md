# 第三阶段 · 在已有引导上接 Set、Start、End

你已经完成了引导内部的步骤。第三阶段从现有的启动调用接起。用户打开网页时先看到原来的页面，在允许的地址点指定按钮，引导才出现。关闭或完成之后，还能从同一个按钮再开一轮。

## 一、先懂原理

### Set · 这个页面允许启动吗？

第三方引导脚本可能被加载到同一个网站的多个页面。比如「填写订单」需要这套引导，「查看历史订单」却用不到。**Set 先判断当前地址，合格才登记启动入口。** 此时页面上还没有引导面板。

`window.location.href` 是地址栏里的完整地址。`new URL(...)` 让浏览器把它拆开。以 `http://localhost:8000/index.html?from=help#top` 为例，可以分别读出下面几部分。

| 取值 | 在这个地址里是什么 | 能回答什么 |
| --- | --- | --- |
| `hostname` | `localhost` | 打开的是哪台主机 |
| `host` | `localhost:8000` | 主机名和它使用的端口 |
| `origin` | `http://localhost:8000` | 协议、主机和端口共同确定的来源 |
| `pathname` | `/index.html` | 打开的是该来源上的哪个路径 |
| `search` 和 `hash` | `?from=help` 和 `#top` | 附带的查询条件和页内位置 |

本课示例规定 **来源与路径都相同就允许**。所以在地址末尾加 `?from=help` 仍然允许，换成 `/history` 就不允许。即使路径一样，把 `localhost` 换成 `127.0.0.1`，得到的也是另一个来源。如果你的页面本来就靠 `?page=…` 或 `#/…` 区分画面，这一部分也应纳入自己的规则。

### Start · 为什么加载页面时可以先不显示第一步？

**登记动作和执行动作发生在两个时刻。** 写 `start(tips.steps)`，程序走到这里就运行引导。写 `button.addEventListener('click', () => start(tips.steps))`，程序走到这里先记下要做的事。用户之后点了按钮，才执行回调里的启动调用。

启动入口是「打开整套引导」的按钮。它可以早已存在于宿主网页上。真正启动后，第一步怎么显示、之后怎么前进，都交给你已经写好的 `start`。

**为什么在 `close()` 里给 `start` 的参数赋值会出问题？** 假设调用方传入的是布尔值 `open`。调用 `start` 时，形参得到的是那一刻的 `true` 或 `false`。`close` 即使写在 `start` 里面，给这个形参写 `open = false` 也只会改到形参。调用方保存的值仍然是原值。普通 TypeScript 允许给普通布尔形参重新赋值，项目的检查规则还可能直接把这行标成错误。

如果调用方需要知道“这一轮已经关了”，可以在调用时把一个函数传给 `start`。这个函数留到关闭时执行，名字叫 `onClosed`。`close()` 清理完自己的资源就调用它，具体怎么更新状态由保存状态的调用方负责。

### End · 结束时该清掉什么，又为什么还能再开？

想象用户**打开 → 关闭 → 再打开**。「宿主网页」就是装上这个引导的业务页面。网页、启动入口和每轮引导各有自己的使用时间。

| 谁在使用 | 例子 | 一轮结束时 |
| --- | --- | --- |
| 宿主网页 | 网页原有的按钮、内容、点击处理 | 继续正常工作 |
| 页面上的启动入口 | 等待用户点击「开始引导」的监听 | 继续等下一次点击 |
| 本轮引导 | 创建的 `box`、本步的规则监听、绑定到窗口的滚动与缩放监听 | 解除本轮监听，移除本轮创建的元素，状态恢复为空闲 |

为什么移除了 `box` 还要解除监听？因为 `resize` 是绑在 `window` 上的。面板消失以后，窗口依然存在，再缩放时旧回调仍可能执行。反过来，如果每次关闭都把页面的启动监听也移除，第二次点击就没人接收了。

第三方脚本要和宿主页面一起工作。用 `addEventListener` 追加自己的处理，让原按钮的业务行为照常执行。结束时依据自己保存的引用清理引导创建的内容。「閉じる」和最后一步的「終了」应走同一条清理路径。

## 二、怎么开始 · 先给现有启动调用加上 URL 判断

**第一件事是找到现在让第一步出现的那一行。** 在 `index.ts` 搜 `start(`。像 `const start = …` 这样的是函数定义，继续找实际调用。旧接法中常见的是 `initialize` 里的 `start(tips.steps);`。如果你的实参不同，后文出现的 `start(tips.steps)` 都沿用自己项目原来的调用。

**1. 在 `tips.ts` 填两个值。** 在现有步骤数组外添加下面的配置。如果已有 `tutorialTips`，核对其中这两个字段即可。示例值分别对应允许的完整页面地址和启动按钮的 CSS 选择器。在目标页面的浏览器控制台输入 `location.origin + location.pathname`，就能读出本例规则需要的地址。把下面两个值换成自己页面的值。

```ts
export const tutorialTips = {
  pageUrl: 'http://localhost:8000/index.html',
  startSelector: '[data-demo-tutorial-start]',
};
```

**2. 在 `step-progress.ts` 添加 URL 判断。** 将 `tutorialTips` 并入文件顶部的现有导入，然后放入下面的完整方法。它只回答能不能启动。

```ts
import { tutorialTips } from './tips';

export function isTutorialPage(href: string): boolean {
  const page = new URL(href);
  const allowed = new URL(tutorialTips.pageUrl);
  return page.origin === allowed.origin && page.pathname === allowed.pathname;
}
```

**3. 在 `index.ts` 验证 Set。** 把 `isTutorialPage` 加入已有的 `./step-progress` 导入。

```ts
import { isTutorialPage } from './step-progress';
```

在找到的原启动位置，先用下面这段包住原调用。如果原本就是点击后启动，把判断放进现有的点击回调。这个中间版本用来单独验证 URL 规则。

```ts
if (isTutorialPage(window.location.href)) {
  start(tips.steps); // 项目原来的启动调用。
}
```

**怎样知道 Set 做对了？** 在允许页面按原来的方式启动，引导能出现。到加载同一脚本的另一个路径，执行相同操作，引导不出现。先确认这两个结果，再接下面的点击入口。

## 三、Set 通了以后，再接 Start 和 End

### Start · 按你的接法，把关闭通知传给 start

**先改一个参数。** 在引导原来的 `start` 声明里，找到你加来传开关的布尔形参，原位置改成 `onClosed?: () => void`。保留原来的步骤参数和其他参数。下面按原有的箭头函数写法列出声明第一行，只覆盖这一行，后面接你已有的函数体。`?` 让原来只传步骤的调用仍然有效。

```ts
const start = (steps: Steps[], onClosed?: () => void): void => {
```

这行适用于原布尔参数只给 `close` 写回的情况。如果 `start` 里还有地方要读取这个布尔值，就保留它作只读输入，把 `onClosed` 加在它后面，调用时写 `start(tips.steps, open, () => setOpen(false))`。

**再改调用方。** 在 `index.ts` 顶部把 `tutorialTips` 合入已有的 `./tips` 导入。下面整段放在**原有的页面初始化函数内部**，替换刚才验证 Set 的 `if` 块。这里的 `open` 只属于这次初始化。若之前为这篇教程在文件顶部新增了 `tutorialOpen`，可以删掉那份重复开关。如果宿主已经提供了读取和更新状态的方法，就直接用它们，点击时读取当前值。

```ts
// 放在已有的 initialize() 内部，页面安装启动入口时执行一次。
let open = false;
function setOpen(value: boolean): void {
  open = value;
}

function launchFromPage(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Element) || !target.closest(tutorialTips.startSelector)) return;
  if (open || !isTutorialPage(window.location.href)) return;

  setOpen(true);
  try {
    start(tips.steps, () => setOpen(false)); // 把函数交给 start，关闭时才执行。
  } catch (error) {
    setOpen(false); // 启动调用抛错时，入口也能恢复。
    throw error;
  }
}

if (isTutorialPage(window.location.href)) {
  document.addEventListener('click', launchFromPage);
}
```

看调用点的第二个参数。`() => setOpen(false)` 会等到本轮关闭才更新外层的值。若写成 `setOpen(false)`，这一行会立即执行更新。现有启动按钮若已经有点击监听，把上面的判断和启动调用合入原回调，入口只登记一次。

### End · 在你现有的 close 里调用回调

在 `start` 内搜实际用来关闭引导的 `close` 或 `cleanUp`。删掉原先给布尔形参写 `false` 的那一行。在本轮监听解除、`box.remove()` 执行之后，加上 `onClosed?.();`。若 `close()` 最终会调用 `cleanUp()`，就把通知放在这个共同出口一次。「閉じる」和最后一步的「終了」都走这里。

```ts
// 原有 cleanUp() 的收尾。项目里的其他清理仍在原位置。
ruleController?.abort();
window.removeEventListener('resize', handleResize);
window.removeEventListener('scroll', handleScroll, true);
box.remove();
onClosed?.(); // 调用 start 收到的函数，通知调用方更新它自己的状态。
```

这里的 `onClosed?.()` 表示“有传回调就调用”。手动移除本轮监听时，事件名、回调和捕获设置与登记时一致。页面的启动监听继续等待下一次点击。宿主卸载整项引导功能时，再用 `document.removeEventListener('click', launchFromPage)` 解除入口监听。

**最后亲手走两次。** 第一次打开引导，中途点「閉じる」，再点原入口，应回到第一步。第二次走到最后点「終了」，再点同一个入口，也应回到第一步。两条路径都只出现一个引导。

<details>
<summary>只用引导容器判断是否已打开的接法</summary>

如果没有其他界面需要显示“引导已打开”，可以沿用原来的 `start(tips.steps)` 和 `cleanUp()`。前提是启动时会同步挂上引导自己的 `box`，关闭或完成时会执行 `box.remove()`。

1. 在 `start` 里搜创建 `box` 的那一行。在创建后、挂到页面前，给这个容器加下面的标记。标记跟随整轮引导，窗口缩放时清空 `box` 的子元素也不会影响它。
2. 在 `launchFromPage` 中保留“点中指定按钮”和 URL 判断。在这两项通过后，使用下面的容器判断和启动调用。采用这一接法时，之前为开关新增的布尔变量、读写和关闭通知都可以去掉。

下面这行放在创建 `box` 之后。

```ts
box.setAttribute('data-demo-tutorial-panel', '');
```

下面两行放在入口的点击回调中。

```ts
if (document.querySelector('[data-demo-tutorial-panel]')) return;
start(tips.steps);
```

这个标记只放在引导创建的容器上。已有唯一标记能标识同一轮容器时，可以直接查询项目原来的标记。结束时 `box.remove()` 会连同标记一起移除，下一次点击自然能重开。仓库里的独立示例使用这种接法。[完整的公开示例](../examples/phase-3/step-progress.ts)

</details>

<details>
<summary>运行第三阶段的公开示例</summary>

在仓库根目录执行以下命令，然后打开 `http://localhost:8000/index.html`。

```sh
cd examples/phase-3
npx --yes --package typescript@5.9.3 tsc --strict --target ES2020 --module ES2020 tips.ts step-progress.ts
python -m http.server 8000 --bind 127.0.0.1
```

</details>
