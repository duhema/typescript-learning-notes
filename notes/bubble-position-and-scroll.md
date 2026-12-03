# Bubble 四向定位：监听 scroll 和 resize

在同一步里，`scroll` 和 `resize` 都要监听。滚动时重算气泡方位，遮罩沿用滚动前的状态。调整窗口大小时，才按你原有的条件重新判断遮罩显隐。切步时仍由新步骤的 `maskEnable` 等配置决定初始状态。

这篇接着现有 `index.ts` 的 `start(steps)` 写，用到 `steps[currentStep].selector`、`createBubble()`、`createPopup()` 和 `updateBox(updatedMask, target)`。原来的 `updateBox` 会执行 `box.replaceChildren(mask)`，所以从 `handleResize` 整段复制出 `handleScroll`，会把拆装遮罩的代码也带进滚动回调。下面只把两个监听共用的**气泡坐标计算**提出来。[仓库中的旧版四向定位代码](https://github.com/duhema/typescript-learning-notes/blob/8b515c6/notes/review-step-display.md)

## 1. 算目标四边到视口边缘的距离

用 `target.getBoundingClientRect()` 取目标在**当前视口**里的边界。比如视口宽 1000、高 600，目标的 `left = 640`、`right = 700`、`top = 220`、`bottom = 260`，得到下面四个数。

| 气泡候选方向 | 可用距离 | 本例 |
| --- | --- | ---: |
| 下 | 视口高 − `rect.bottom` | 340 px |
| 左 | `rect.left` | **640 px** |
| 上 | `rect.top` | 220 px |
| 右 | 视口宽 − `rect.right` | 300 px |

本例即使下方放得下，仍然选左，因为左侧空间最大。并列时按 **下 → 左 → 上 → 右** 取第一个最大值。四边都是 250 px 就选下，只有左和上并列最大就选左。

## 2. 从 `updateBox` 里提取气泡定位

在 `start()` 里找到 `const updateBox =`。在它**上面**加入下面这段。`currentBubble` 保存 `createBubble()` 返回的那一对元素。尖角沿用原来的 8 px，外层 `bubble` 沿用相对文档原点的绝对定位。如果旧版还按 `isbubbleOnLeft`、`isbubbleOnBelow` 等字段设置位置，把那段定位替换掉，让下面的函数统一决定方向。

```ts
type BubbleParts = ReturnType<typeof createBubble>;
let currentBubble: BubbleParts | null = null;

const positionBubble = (target: HTMLElement, { bubble, arrow }: BubbleParts): void => {
  const rect = target.getBoundingClientRect();
  const size = bubble.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const tip = 8;
  const clamp = (value: number, limit: number) => Math.max(0, Math.min(value, limit));

  const below = clamp(clientHeight - rect.bottom, clientHeight);
  const left = clamp(rect.left, clientWidth);
  const above = clamp(rect.top, clientHeight);
  const right = clamp(clientWidth - rect.right, clientWidth);
  const largest = Math.max(below, left, above, right);

  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  let x = clamp(centerX - size.width / 2, clientWidth - size.width);
  let y = clamp(centerY - size.height / 2, clientHeight - size.height);
  let angle: number;

  if (below === largest) {
    y = rect.bottom + tip;
    angle = 0;
  } else if (left === largest) {
    x = rect.left - tip - size.width;
    angle = 90;
  } else if (above === largest) {
    y = rect.top - tip - size.height;
    angle = 180;
  } else {
    x = rect.right + tip;
    angle = -90;
  }

  bubble.style.left = `${x + window.scrollX}px`;
  bubble.style.top = `${y + window.scrollY}px`;
  if (angle === 0 || angle === 180) {
    arrow.style.left = `${clamp(centerX - x, size.width)}px`;
    arrow.style.top = angle === 0 ? '0' : '100%';
  } else {
    arrow.style.left = angle === 90 ? '100%' : '0';
    arrow.style.top = `${clamp(centerY - y, size.height)}px`;
  }
  arrow.style.transformOrigin = '50% 100%';
  arrow.style.transform = `translate(-50%, -100%) rotate(${angle}deg)`;
  arrow.style.display = 'block';
};
```

`x`、`y` 和四边距离都使用视口坐标。最后写入绝对定位的 `left`、`top` 时才加一次页面滚动量。选下或上时气泡可左右平移，尖角对着目标的水平中点。选左或右时同理。若最大的一侧仍比气泡窄或矮，这份代码仍保留选中的方向，气泡可能部分超出视口。

## 3. 在 `updateBox` 里创建并保存本步气泡

用下面这段替换原来的 `updateBox`。先把气泡加入页面，再测量实际宽高。没有可布局的目标时，照旧显示居中的 `createPopup()`。

```ts
const updateBox = (mask: SVGSVGElement, target: HTMLElement | null): void => {
  currentBubble = null;
  box.replaceChildren(mask);
  if (!target || target.getClientRects().length === 0) {
    box.append(createPopup());
    return;
  }

  currentBubble = createBubble();
  currentBubble.bubble.style.width = 'min(280px, calc(100vw - 24px))';
  box.append(currentBubble.bubble);
  positionBubble(target, currentBubble);
};
```

在 `proceedToStep()` 里，照旧按本步配置生成遮罩，调用 `updateBox(updatedMask, target)`，再执行一次 `bindProgress(step)`。在 `handleResize()` 里保留原有的窗口尺寸判断、遮罩更新和 `updateBox(updatedMask, target)`。这样两个入口都会使用新的选边规则，原项目用于显隐遮罩的条件也能继续生效。

## 4. 给 scroll 单独注册监听

在 `handleResize` 旁边，把你从它复制出来的**整个 `handleScroll`** 换成下面这段。它读取当前步骤的目标，调用第 2 节的定位函数。滚动前遮罩开着就继续开着，关着也继续关着。

```ts
const handleScroll = (): void => {
  if (!currentBubble || !currentBubble.bubble.isConnected) return;
  const selector = steps[currentStep]?.selector;
  const target = selector ? document.querySelector<HTMLElement>(selector) : null;
  if (target && target.getClientRects().length > 0) {
    positionBubble(target, currentBubble);
  }
};
```

找到原来的 `window.addEventListener('resize', handleResize)`。把这一处和你加过的旧 `scroll` 注册整理成下面两行，放在 `start()` 内、两个回调定义之后、首次调用 `proceedToStep` 之前。每次启动引导只注册一次。`capture: true` 也能收到内层滚动容器的滚动事件。

```ts
window.addEventListener('resize', handleResize);
window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
```

在现有的 `cleanUp()` 里、`box.remove()` 前补齐下面三行。移除 `scroll` 监听时的 `true` 对应注册时的 `capture: true`。关闭引导或走到最后一步，都经过这处清理。

```ts
window.removeEventListener('resize', handleResize);
window.removeEventListener('scroll', handleScroll, true);
currentBubble = null;
```

原来的整页绝对定位 SVG 与普通文档流目标会一起滚动，孔洞自然跟随。若目标是 `sticky` 元素或位于独立滚动面板里，它在文档中的位置也可能改变。此时若使用挖孔遮罩，可将原 `updateMask` 中计算孔洞并写入 `spotlight`、`border` 的 `d` 的几行提取出来，在 `handleScroll` 中定位气泡后同步孔洞。遮罩尺寸、`style.display` 和挂载节点仍交给原来的切步与 `resize` 代码。

## 5. 在浏览器里验收

| 实际操作 | 应看到的结果 |
| --- | --- |
| 把目标放在正方形视口中央，让四边距离完全相同 | 气泡在下，尖角朝上 |
| 让左和上并列最大，再让上和右并列最大 | 第一次选左，第二次选上 |
| 固定窗口大小，滚动到另一侧空间变得最大 | 气泡当场换边，尖角跟着转，再滚回来也能换回 |
| 在遮罩可见时连续滚动，包括把目标滚出视口再滚回来 | 同一个遮罩始终挂载，显隐状态保持，步骤编号不变 |
| 调整窗口大小，触发项目原有的隐藏遮罩条件，再滚动 | `resize` 可以隐藏遮罩，之后的 `scroll` 也保持隐藏。调回原大小时按原条件恢复 |
| 在输入步骤填入合格文字后滚动，再关闭引导并滚动、缩放 | 滚动时「次へ」仍可用，关闭后引导不会重新出现 |
