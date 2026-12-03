# 气泡四向定位与滚动监听

上一版在目标滚出屏幕后仍然为它选边。宽窗口的左侧空间可能一直最大，结果目标已经看不到，气泡还留在左边。现在先判断目标在窗口或滚动面板内还露出多少，再定位。完全离开时隐藏气泡，里面的尖角也一起消失。滚回时两者重新显示。

## 1. 在 `tips.ts` 放设定

把下面这项加在原 `tips` 对象上方。空间最大的方向胜出，并列时按**下、左、上、右**选第一个。[配置示例](../examples/tips.ts)

```ts
export const bubbleSettings = {
  width: 'min(280px, calc(100vw - 24px))',
  tip: 8,
  sideOrder: ['below', 'left', 'above', 'right'] as const,
};
```

## 2. 在 `step-progress.ts` 替换定位方法

在文件顶部从 `'./tips'` 导入 `bubbleSettings`。将旧的 `BubbleParts` 和 `positionBubble` 替换成下面这一段。气泡用 `position: fixed`，位置直接取视口坐标。移除旧版给气泡坐标加 `window.scrollX`、`window.scrollY` 的代码。[方法示例](../examples/step-progress.ts)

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

export function positionBubble(target: HTMLElement | null, { bubble, arrow }: BubbleParts): void {
  const { clientWidth: width, clientHeight: height } = document.documentElement;
  const rect = target && visibleTargetRect(target, width, height);
  bubble.style.display = rect ? '' : 'none';
  if (!rect) return;

  const { tip, sideOrder } = bubbleSettings;
  const space = { below: height - rect.bottom, left: rect.left, above: rect.top, right: width - rect.right };
  let side: keyof typeof space = sideOrder[0];
  for (const candidate of sideOrder) {
    if (space[candidate] > space[side]) side = candidate;
  }

  // 气泡固定在视口上，目标、气泡、尖角都使用同一套坐标。
  bubble.style.position = 'fixed';
  const size = bubble.getBoundingClientRect();
  const centerX = (rect.left + rect.right) / 2;
  const centerY = (rect.top + rect.bottom) / 2;
  let x = centerX - size.width / 2;
  let y = centerY - size.height / 2;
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
  x = Math.max(0, Math.min(x, width - size.width));
  y = Math.max(0, Math.min(y, height - size.height));
  bubble.style.left = `${x}px`;
  bubble.style.top = `${y}px`;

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

例如目标只有底部 12 px 露在窗口顶部，定位时只取这 12 px 的中点。再滚过这 12 px，气泡就隐藏。滚动发生在页面内部的面板时，同样使用面板裁剪后可见的那一部分。

## 3. 在 `start` 里接回原来的两个监听

下面都写在 `step-progress.ts` 的 `start(steps)` 内。原来的 `box` 挂在 `document.body` 下，放在带滚动裁剪或 `transform` 的业务面板外。`box` 自身保持无 `transform`。在 `createBubble()` 中沿用 `bubble.append(bubbleContent, arrow)`，移除外壳旧的定位平移，让 `left/top` 定位外壳，尖角保留自己的旋转。

**替换 `updateBox`。** `currentBubble` 只存本次引导的气泡。无 `selector` 的说明步骤继续显示居中弹窗。有 `selector` 的步骤即使目标临时不存在，也可以在之后滚回来时找到它。

```ts
let currentBubble: BubbleParts | null = null;

const updateBox = (mask: SVGSVGElement, target: HTMLElement | null): void => {
  currentBubble = null;
  box.replaceChildren(mask);
  if (!steps[currentStep]?.selector) {
    box.append(createPopup());
    return;
  }

  currentBubble = createBubble();
  currentBubble.bubble.style.width = bubbleSettings.width;
  box.append(currentBubble.bubble);
  positionBubble(target, currentBubble);
};
```

**保留 `handleResize` 里原有的四个方位条件。** 在这四个条件之后，找到你最后一个 `else`，将它的内容写成下面三行。`box.replaceChildren()` 清空容器，`return` 结束本次缩放处理。下次缩放命中你的原条件时，走原来的 `updateBox(updatedMask, target)` 重建。

```ts
currentBubble = null;
box.replaceChildren();
return;
```

这个 `else` 属于 `handleResize`。第 2 节 `positionBubble` 最后的 `else` 表示**右边空间最大**，它只设置气泡位置和尖角。

**把原先复制的 `handleScroll` 换成下面这几行。** 它和 `handleResize` 一样从当前步骤取得目标，滚动时只调用定位方法。目标滚出屏幕后，遮罩仍然显示。若上一次 `resize` 已经清空容器，滚动时容器继续保持空。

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

## 4. 用大窗口验收

| 实际操作 | 应看到什么 |
| --- | --- |
| 在 1920 × 1080 的窗口，把目标放在屏幕偏右、左侧空间最大的位置，再往下滚 | 目标仍可见时，尖角对准露出的部分。目标底边到达视口顶边时，气泡和尖角一起隐藏，遮罩仍在 |
| 反向滚动，让同一个目标从顶部露出 | 气泡和尖角当场重新显示，按此刻四边的空间选边 |
| 把目标滚出有独立滚动条的面板，但面板仍在屏幕中央 | 气泡和尖角随目标隐藏，滚回来后重新定位 |
| 四边留白相同，再分别试左与上、上与右并列最大 | 三次分别选下、左、上 |
| 调整窗口，触发 `handleResize` 的最后一个 `else`，再来回滚动 | `box` 的子节点数保持为 0。再次缩放并命中原方位条件后，按本步配置重建 |
| 关闭引导，然后滚动或调整窗口 | 气泡和遮罩都不会重现 |
