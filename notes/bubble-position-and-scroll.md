# 气泡四向定位与滚动监听

窗口最大化和手动缩小时都按同一条规则选边。量出目标四周到视口边缘的距离，在放得下气泡和尖角的方向里选空间最大的一边。距离相同就依次选**下、左、上、右**。

## 1. 在 `tips.ts` 放设定

沿用 `tips.ts` 中的 `bubbleSettings`。首次接入时，把下面这项放在 `tips` 对象上方。`tip` 是尖角伸出气泡的长度，`sideOrder` 是并列时的优先顺序。[配置示例](../examples/tips.ts)

```ts
export const bubbleSettings = {
  width: 'min(280px, calc(100vw - 24px))',
  tip: 8,
  sideOrder: ['below', 'left', 'above', 'right'] as const,
};
```

## 2. 在 `step-progress.ts` 替换定位方法

在文件顶部从 `'./tips'` 导入 `bubbleSettings`。从 `type BubbleParts` 起，到 `positionBubble` 的结束花括号为止，用下面这段完整替换。气泡用 `position: fixed`，位置直接取视口坐标。移除旧版给气泡坐标加 `window.scrollX`、`window.scrollY` 的代码。[方法示例](../examples/step-progress.ts)

<details>
<summary>展开并复制定位代码</summary>

```ts
type BubbleParts = { bubble: HTMLDivElement; arrow: HTMLSpanElement };

function visibleTargetRect(target: HTMLElement, width: number, height: number) {
  const rect = target.getBoundingClientRect();
  let left = Math.max(0, rect.left);
  let top = Math.max(0, rect.top);
  let right = Math.min(width, rect.right);
  let bottom = Math.min(height, rect.bottom);

  // 内层面板可能已经把目标滚出去了，即使它的坐标还在窗口内。
  for (let panel = target.parentElement; panel && panel !== document.documentElement; panel = panel.parentElement) {
    const style = getComputedStyle(panel);
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
    const bounds = panel.getBoundingClientRect();
    if (style.overflowX !== 'visible') {
      const scale = bounds.width / (panel.offsetWidth || 1);
      const x = bounds.left + panel.clientLeft * scale;
      left = Math.max(left, x);
      right = Math.min(right, x + panel.clientWidth * scale);
    }
    if (style.overflowY !== 'visible') {
      const scale = bounds.height / (panel.offsetHeight || 1);
      const y = bounds.top + panel.clientTop * scale;
      top = Math.max(top, y);
      bottom = Math.min(bottom, y + panel.clientHeight * scale);
    }
  }
  return left < right && top < bottom ? { left, top, right, bottom } : null;
}

export function positionBubble(target: HTMLElement | null, { bubble, arrow }: BubbleParts): 'no-space' | void {
  if (bubble.style.position !== 'fixed') bubble.style.position = 'fixed';
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  const rect = target && visibleTargetRect(target, width, height);
  if (!rect) {
    bubble.style.visibility = 'hidden';
    return;
  }

  const { tip, sideOrder } = bubbleSettings;
  const size = bubble.getBoundingClientRect();
  const space = { below: height - rect.bottom, left: rect.left, above: rect.top, right: width - rect.right };
  let side: keyof typeof space | undefined;
  for (const candidate of sideOrder) {
    const vertical = candidate === 'below' || candidate === 'above';
    const needed = (vertical ? size.height : size.width) + tip;
    if (space[candidate] >= needed && (side === undefined || space[candidate] > space[side])) {
      side = candidate;
    }
  }
  if (side === undefined || size.width > width || size.height > height) return 'no-space';

  const centerX = (rect.left + rect.right) / 2;
  const centerY = (rect.top + rect.bottom) / 2;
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
}
```

</details>

上下方向要留出气泡的高度加上尖角，左右方向要留出气泡的宽度加上尖角。四边都放不下时，定位方法返回 `'no-space'`，由调用它的监听决定如何处理。

## 3. 在 `start` 里接回原来的两个监听

下面都写在 `step-progress.ts` 的 `start(steps)` 内。原来的 `box` 挂在 `document.body` 下，放在带滚动裁剪或 `transform` 的业务面板外。`box` 自身保持无 `transform`。在 `createBubble()` 中沿用 `bubble.append(bubbleContent, arrow)`，移除外壳旧的定位平移，让 `left/top` 定位外壳，尖角保留自己的旋转。

**替换 `updateBox`。** 挂载气泡后才能量到实际宽高。只有四边都放不下时，这个函数才返回 `false`。无 `selector` 的步骤照旧显示居中弹窗。

```ts
let currentBubble: BubbleParts | null = null;

const updateBox = (mask: SVGSVGElement, target: HTMLElement | null): boolean => {
  currentBubble = null;
  box.replaceChildren(mask);
  if (!steps[currentStep]?.selector) {
    box.append(createPopup());
    return true;
  }

  currentBubble = createBubble();
  currentBubble.bubble.style.width = bubbleSettings.width;
  currentBubble.bubble.style.visibility = 'hidden';
  box.append(currentBubble.bubble);
  return positionBubble(target, currentBubble) !== 'no-space';
};
```

**修改 `handleResize` 的末尾。** 保留原来按当前步骤生成 `updatedMask` 的代码。用下面这段替换旧的四方向判断及末尾的 `updateBox(updatedMask, target)`。选边和尺寸判断已在定位方法里做过。四边都放不下时，沿用你原来最后一个 `else` 里的 `box.replaceChildren()` 清空遮罩。再次调整窗口、空间足够时，`updateBox` 会按本步配置恢复显示。

```ts
if (!updateBox(updatedMask, target)) {
  currentBubble = null;
  box.replaceChildren();
  return;
}
```

**`handleScroll` 只定位已有气泡。** 空间足够就移动气泡和尖角。放不下就沿用上一次的位置。这里不调用 `updateBox`，遮罩、按钮和本步的输入都保留。若上一次 `resize` 已经清空容器，第一行直接返回。

```ts
const handleScroll = (): void => {
  if (!currentBubble) return;
  const selector = steps[currentStep]?.selector;
  const target = selector ? document.querySelector<HTMLElement>(selector) : null;
  positionBubble(target, currentBubble);
};
```

**把两个监听并排注册一次**，放在首次启动步骤之前。用第二行替换项目里原来的滚动注册，包括以前把 `scroll` 绑到 `handleResize` 的写法。`true` 让同一个监听也能收到内层面板滚动。`bindProgress(step)` 仍只在切步时调用。

```ts
window.addEventListener('resize', handleResize);
window.addEventListener('scroll', handleScroll, true);
```

在原来的 `cleanUp()` 中、`box.remove()` 之前清理。

```ts
window.removeEventListener('resize', handleResize);
window.removeEventListener('scroll', handleScroll, true);
currentBubble = null;
```

## 4. 在同一个浏览器窗口里验证

| 操作 | 应看到的结果 |
| --- | --- |
| 将浏览器最大化，滚动同一个目标，使空间最大的一边发生变化，再还原窗口、用鼠标拖小，重复滚动 | 两种窗口状态都按当前四边的空间选边，气泡换边时尖角仍朝向目标 |
| 在输入步骤填入有效文字，让「次へ」获得焦点，再滚动页面或内层面板 | 同一气泡重新定位，遮罩保持原状，输入值、按钮焦点和可用状态保留 |
| 滚动到四边都放不下的位置，再拖动窗口边框，让四边仍然放不下 | 滚动时保留原遮罩。调整窗口后容器被清空，继续滚动也不会重建。再把窗口拉大到有空间时，本步按配置重新显示 |
