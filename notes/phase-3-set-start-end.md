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

启动入口是「打开整套引导」的按钮。它可以早已存在于宿主网页上。真正启动后，第一步怎么显示、之后怎么前进，都交给你已经写好的 `start`。正在运行时再次点入口，应继续当前这一轮，因此用一个布尔值记录“引导已打开”。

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

### Start · 用指定按钮触发现有的 start

在 `index.ts` 顶部的 `./tips` 导入里加入 `tutorialTips`，并在函数外声明运行状态。这样启动入口和原来的 `cleanUp` 都能访问同一个值。项目若已有等价的运行状态，就沿用它。

```ts
import { tutorialTips } from './tips'; // 合入已有导入时，每个名字只出现一次。

let tutorialOpen = false;
```

原来随页面自动启动的项目，在页面初始化时只执行一次的位置，**用下面整段替换刚才验证 Set 的 `if` 块**。`closest` 会从实际点中的元素向上找，即使点在启动按钮里的图标上，也能认出这个按钮。若启动按钮已有自己的点击监听，只把 `launchFromPage` 中的判断和启动调用合进原回调，入口只登记一次。

```ts
function launchFromPage(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Element) || !target.closest(tutorialTips.startSelector)) return;
  if (tutorialOpen || !isTutorialPage(window.location.href)) return;

  tutorialOpen = true; // 本轮运行中，再点入口也只显示一个引导。
  start(tips.steps);   // 真正的启动调用只留在这里。
}

if (isTutorialPage(window.location.href)) {
  document.addEventListener('click', launchFromPage);
}
```

现在刷新允许页面，页面会等待。点旁边的普通按钮，引导继续等待。点指定入口，原来的第一步才出现。点击时再检查一次 URL，可以应对网页在同一个标签页里已切换路径的情况。若宿主从别的路径首次切入允许页面，在该页初始化时登记入口即可。

### End · 把已有的 cleanUp 接到两个出口

在 `index.ts` 搜 `const cleanUp =`。确认关闭按钮和最后一步完成都会调用它。下面是原接法涉及的清理行。已有的行只核对，保留项目中其他清理，在末尾补上恢复空闲的那一行。

```ts
ruleController?.abort(); // 结束用这个 signal 注册的本步监听。
window.removeEventListener('resize', handleResize);
window.removeEventListener('scroll', handleScroll, true); // 与注册时的捕获参数相同。
box.remove();            // 移除本轮引导自己的容器。
tutorialOpen = false;    // 下一次点击入口可以开始新的一轮。
```

手动移除监听时，事件名、回调函数和捕获设置要与登记时一致。如果其他本轮监听已绑定到一个 `AbortController`，在这里结束对应的控制器即可。页面的 `launchFromPage` 一直留到宿主卸载整项引导功能时再移除。

**最后亲手走两次。** 第一次打开引导，中途点「閉じる」，再点原入口，应回到第一步。第二次走到最后点「終了」，再点同一个入口，也应回到第一步。这两条路径都只出现一个引导，宿主原有按钮照常工作，第三阶段就接通了。

需要对照完整文件时，可以查看已运行验证过的独立示例。[公开示例源码](../examples/phase-3/) · [逐文件示例与运行命令](https://github.com/duhema/typescript-learning-notes/blob/ce2ec6e9d4244b69097dfeadbe95b49310c0785d/notes/phase-3-set-start-end.md)
