# 气泡四向定位与滚动监听

窗口最大化和手动缩小时都按同一条规则选边。量出目标四周到视口边缘的距离，在放得下气泡和尖角的方向里选空间最大的一边。距离相同就依次选**下、左、上、右**。

## 1. 在 `tips.ts` 放设定

沿用 `tips.ts` 中的 `bubbleSettings`。首次接入时，把下面这项放在 `tips` 对象上方。`tip` 是尖角伸出气泡的长度，`sideOrder` 是并列时的优先顺序。[配置示例](../examples/tips.ts)

```ts
export const bubbleSettings = {
  width: 'min(280px, calc(100vw - 24px))',
  tip: 8,
  // 多个方向空间相等时，排在前面的方向优先。
  sideOrder: ['below', 'left', 'above', 'right'] as const,
};
```

> **可跳过的练习**　让下和左都剩 150，且都放得下气泡。按 `sideOrder` 从头读，应先选下。

## 2. 在 step-progress.ts 换掉旧定位

在文件顶部从 `'./tips'` 导入 `bubbleSettings`。搜 `type BubbleParts`，从这一行开始，到旧 `resizeBubble` 的结束花括号为止（更早版本到 `positionBubble` 为止），把整个范围换成下面三段，按顺序复制。

### 比较目标四侧的空间

用窗口大小减去目标边缘就能得到四侧距离。上下要放得下气泡的高度加尖角，左右要放得下它的宽度加尖角。按设定顺序比较，只有距离更大才换边，所以并列时先选下，再选左、上、右。

```ts
type BubbleParts = { bubble: HTMLDivElement; arrow: HTMLSpanElement };
type StepBubble = BubbleParts & { mask: SVGSVGElement };

function chooseSide(rect: DOMRect, size: DOMRect, width: number, height: number): string {
  const { tip, sideOrder } = bubbleSettings;
  if (size.width > width || size.height > height) return '';
  const space = {
    below: height - rect.bottom,
    left: rect.left,
    above: rect.top,
    right: width - rect.right,
  };
  let side = '';
  let largest = -1;
  for (const candidate of sideOrder) {
    const vertical = candidate === 'below' || candidate === 'above';
    const needed = (vertical ? size.height : size.width) + tip;
    // 严格大于才换边。相等时保留先遇到的方向，即下、左、上、右。
    if (space[candidate] >= needed && space[candidate] > largest) {
      side = candidate;
      largest = space[candidate];
    }
  }
  return side;
}
```

> **可跳过的练习**　假设四侧都放得下，下、左、上、右各剩 160、220、220、100。沿着循环走一遍，应选左。

### 摆放气泡和尖角

用 `target.getBoundingClientRect()` 直接读目标在窗口里的位置。气泡用 `position: fixed`，所以这组坐标可以直接写进 `left` 和 `top`。选下方时气泡顶边对着目标底边，尖角朝上，其余三边按同样关系放置。

```ts
export function positionBubble(target: HTMLElement | null, { bubble, arrow }: BubbleParts): 'placed' | 'no-space' | void {
  if (bubble.style.position !== 'fixed') bubble.style.position = 'fixed';
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  // 目标和固定定位的气泡都用窗口坐标，滚动后直接重新读取。
  const rect = target?.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0 ||
      rect.right <= 0 || rect.bottom <= 0 || rect.left >= width || rect.top >= height) {
    bubble.style.visibility = 'hidden';
    return;
  }

  const size = bubble.getBoundingClientRect();
  const side = chooseSide(rect, size, width, height);
  if (!side) return 'no-space';

  const tip = bubbleSettings.tip;
  // 尖角对准目标在窗口内露出的部分。
  const centerX = (Math.max(0, rect.left) + Math.min(width, rect.right)) / 2;
  const centerY = (Math.max(0, rect.top) + Math.min(height, rect.bottom)) / 2;
  // 先居中并限制在窗口内。下面只改所选方向需要的那个坐标。
  let x = Math.max(0, Math.min(centerX - size.width / 2, width - size.width));
  let y = Math.max(0, Math.min(centerY - size.height / 2, height - size.height));
  let angle: number;
  if (side === 'below') {
    y = rect.bottom + tip;
    angle = 0;
  } else if (side === 'left') {
    x = rect.left - size.width - tip;
    angle = 90;
  } else if (side === 'above') {
    y = rect.top - size.height - tip;
    angle = 180;
  } else {
    x = rect.right + tip;
    angle = -90;
  }
  bubble.style.left = `${x}px`;
  bubble.style.top = `${y}px`;
  bubble.style.visibility = '';

  if (side === 'below' || side === 'above') {
    arrow.style.left = `${centerX - x}px`;
    arrow.style.top = side === 'below' ? '0' : '100%';
  } else {
    arrow.style.left = side === 'left' ? '100%' : '0';
    arrow.style.top = `${centerY - y}px`;
  }
  arrow.style.transformOrigin = '50% 100%';
  arrow.style.transform = `translate(-50%, -100%) rotate(${angle}deg)`;
  arrow.style.display = 'block';
  return 'placed';
}
```

> **可跳过的练习**　目标底边在 130，尖角高 8。选下方时，气泡的 top 应为 138，尖角向上。

### 让缩放处理空间不足

普通缩放只对已有气泡重新定位。若四边都放不下，走原来的 `box.replaceChildren()`。下次缩放先让同一个气泡恢复可测量的宽高，确认放得下，再挂回原遮罩。

```ts
export function resizeBubble(box: HTMLElement, target: HTMLElement | null, parts: StepBubble): void {
  const { bubble, mask } = parts;
  if (bubble.parentNode === box) {
    // 只有 resize 会调用这里，四边都放不下才清空遮罩。
    if (positionBubble(target, parts) === 'no-space') box.replaceChildren();
    return;
  }

  // 上次缩放已清空容器。先挂回原气泡量尺寸，能放下时再挂回原遮罩。
  box.append(bubble);
  if (positionBubble(target, parts) === 'placed') box.prepend(mask);
  else bubble.remove();
}
```

> **可跳过的练习**　在纸上写“空间够 → 缩小到放不下 → 滚动 → 放大到放得下”。遮罩应依次为显示、清空、继续清空、恢复。

## 3. 在 `start` 里接回原来的两个监听

下面都写在 `step-progress.ts` 的 `start(steps)` 内。原有尖角使用绝对定位，未旋转时尖端朝上，高度与 `tip` 一致。原来的 `box` 挂在 `document.body` 下，放在带滚动裁剪或 `transform` 的业务面板外。`box` 自身保持无 `transform`。在 `createBubble()` 中沿用 `bubble.append(bubbleContent, arrow)`，移除外壳旧的定位平移，让 `left/top` 定位外壳，尖角保留自己的旋转。

**搜 `const updateBox =`，替换整个函数，并在它前面保留一份 `currentBubble` 声明。** 进入或切换步骤时，由它挂载并保存本步的遮罩和气泡。无 `selector` 的说明步骤照旧显示居中弹窗。

```ts
let currentBubble: StepBubble | null = null;

const updateBox = (mask: SVGSVGElement, target: HTMLElement | null): void => {
  currentBubble = null;
  box.replaceChildren(mask);
  if (!steps[currentStep]?.selector) {
    box.append(createPopup());
    return;
  }

  const parts = createBubble();
  currentBubble = { bubble: parts.bubble, arrow: parts.arrow, mask };
  currentBubble.bubble.style.width = bubbleSettings.width;
  currentBubble.bubble.style.visibility = 'hidden';
  box.append(currentBubble.bubble);
  positionBubble(target, currentBubble);
};
```

> **可跳过的练习**　在纸上准备一个带 `selector` 的步骤和一个说明步骤。前者应创建气泡，后者应创建居中弹窗。

**搜 `const handleResize =`，用下面两段函数替换整个旧回调。** 已有同名的 `getCurrentTarget` 时一并替换。 删掉旧回调里生成 `updatedMask` 和调用 `updateBox` 的代码。普通缩放只移动已有气泡和尖角。四边都放不下时才执行 `box.replaceChildren()`。下次缩放有空间时，挂回本步原来的遮罩和气泡。

```ts
const getCurrentTarget = (): HTMLElement | null => {
  const selector = steps[currentStep]?.selector;
  return selector ? document.querySelector<HTMLElement>(selector) : null;
};

const handleResize = (): void => {
  if (currentBubble) resizeBubble(box, getCurrentTarget(), currentBubble);
};
```

> **可跳过的练习**　假设当前是居中弹窗，`currentBubble` 为 `null`。读一次 `handleResize`，它会直接结束。

**搜 `const handleScroll =`，用下面的回调替换整段。** 它只定位仍在容器里的气泡。 空间不够就沿用上次的位置。上一次缩放若已清空容器，滚动直接返回。遮罩开着就保持开启，关着就保持关闭。

```ts
const handleScroll = (): void => {
  // resize 清空过容器时直接返回，滚动不会挂回遮罩。
  if (!currentBubble || currentBubble.bubble.parentNode !== box) return;
  positionBubble(getCurrentTarget(), currentBubble);
};
```

> **可跳过的练习**　假设上次缩放已经清空容器。沿着 `handleScroll` 读第一行，滚动后容器仍应为空。

**把两个监听并排注册一次**，放在首次启动步骤之前。用第二行替换项目里原来的滚动注册，包括以前把 `scroll` 绑到 `handleResize` 的写法。`true` 让同一个监听也能收到内层面板滚动。`bindProgress(step)` 仍只在切步时调用。

```ts
window.addEventListener('resize', handleResize);
window.addEventListener('scroll', handleScroll, true);
```

> **可跳过的练习**　写下“拖窗口边框”和“在内层面板滚动”两个操作，为它们分别配上 `handleResize` 和 `handleScroll`。

在原来的 `cleanUp()` 中、`box.remove()` 之前清理。

```ts
window.removeEventListener('resize', handleResize);
window.removeEventListener('scroll', handleScroll, true);
currentBubble = null;
```

> **可跳过的练习**　在草稿里将登记和清理的两行 `scroll` 监听配对。它们的回调和第三个参数都应相同。

## 4. 在同一个浏览器窗口里验证

| 操作 | 应看到的结果 |
| --- | --- |
| 将浏览器最大化，滚动同一个目标，使空间最大的一边发生变化，再还原窗口、用鼠标拖小，重复滚动 | 两种窗口状态都按当前四边的空间选边，气泡换边时尖角仍朝向目标 |
| 在左侧空间最大的输入步骤填入有效文字，让「次へ」获得焦点，然后只拖窄窗口，使下方变成放得下气泡且空间最大的一侧 | 气泡从左侧移到下方，尖角朝上。遮罩和按钮还是原来的节点，输入值、按钮焦点和可用状态保留 |
| 滚动到四边都放不下的位置，再拖动窗口边框，让四边仍然放不下 | 滚动时保留原遮罩。调整窗口后容器被清空，继续滚动也不会重建。再把窗口拉大到有空间时，原遮罩和原气泡重新显示 |
