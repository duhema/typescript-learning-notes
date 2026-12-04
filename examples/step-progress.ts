import {
  bubbleSettings,
  nextButtonColors,
  type LegacyStepRule,
  type StepRule,
} from './tips';

export type { StepRule } from './tips';

export function observeStepRule(
  rule: StepRule | undefined,
  getStepTarget: () => HTMLElement | null,
  signal: AbortSignal,
  report: (matched: boolean, userAction: boolean) => void,
): () => boolean {
  if (!rule) return () => true; // 纯说明步骤可以直接点「次へ」。

  const controls: StepRule[] = []; // 只装本步配置的控件条件。
  const clicked: StepRule[] = []; // 切步后重新开始记。
  // 监听需要知道有哪些控件。下面的 passes 仍按配置里的 AND／OR 分组判断。
  function collect(item: StepRule): void {
    if ('rules' in item) {
      for (const child of item.rules) collect(child);
    } else {
      controls.push(item);
    }
  }
  collect(rule);

  function targetOf(selector?: string): HTMLElement | null {
    if (selector === undefined) return getStepTarget();
    return document.querySelector<HTMLElement>(selector);
  }

  // 本步的 selector 可以指向一个输入框，也可以指向整组的容器。
  function optionsFor(target: HTMLElement | null, type: string, name?: string): HTMLInputElement[] {
    const options: HTMLInputElement[] = [];
    if (!target) return options;
    const inputs = target instanceof HTMLInputElement ? [target] : target.querySelectorAll('input');
    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i];
      if (input.type !== type) continue;
      if (name !== undefined && input.name !== name) continue;
      options.push(input);
    }
    return options;
  }

  // 只回答“本步现在通过了吗”。改按钮和切步由 index.ts 决定。
  function passes(item: StepRule): boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return false;
      for (const child of item.rules) {
        const matched = passes(child);
        if (item.type === 'and' && !matched) return false;
        if (item.type === 'or' && matched) return true;
      }
      return item.type === 'and';
    }
    if (item.type === 'click') return clicked.includes(item);
    const target = targetOf(item.target);
    if (item.type === 'input') {
      if (!(target instanceof HTMLInputElement)) return false;
      if (target.type === 'radio' || target.type === 'checkbox') return false;
      return target.value.search(item.pattern) !== -1; // 找到时返回字符位置，找不到返回 -1。
    }
    let hasOption = false;
    for (const option of optionsFor(target, item.type, item.name)) {
      if (option.value === '') continue; // 空 value 是占位项。
      hasOption = true;
      if (option.checked) return item.checked !== false;
    }
    // 有有效选项、而且都没勾，才满足显式的 checked: false。
    return hasOption && item.checked === false;
  }

  const read = () => passes(rule);
  let lastMatched = read();
  function notify(matched = read()): void {
    lastMatched = matched;
    report(matched, true);
  }

  window.addEventListener('input', event => {
    for (const item of controls) {
      if (item.type === 'input' && targetOf(item.target) === event.target) {
        notify();
        return;
      }
    }
  }, { signal });

  window.addEventListener('change', event => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement)) return;
    for (const item of controls) {
      if (item.type !== 'radio' && item.type !== 'checkbox') continue;
      if (field.type !== item.type) continue;
      if (item.name !== undefined && field.name !== item.name) continue;
      const options = optionsFor(targetOf(item.target), item.type, item.name);
      if (options.includes(field)) {
        notify();
        return;
      }
      // 同一表单的同名 radio 在容器外被选，也可能使本组选项取消。
      if (field.type !== 'radio' || !field.name) continue;
      for (const option of options) {
        if (option.name !== field.name || option.form !== field.form) continue;
        const matched = read();
        if (matched !== lastMatched) {
          notify(matched);
          return;
        }
        break;
      }
    }
  }, { signal });

  let pendingClick: Event | undefined;
  function finishClick(event: Event): void {
    if (event !== pendingClick || signal.aborted) return;
    pendingClick = undefined;
    notify();
  }
  window.addEventListener('click', event => {
    for (const item of controls) {
      if (item.type !== 'click') continue;
      const target = targetOf(item.target);
      if (!target || !event.composedPath().includes(target)) continue; // 点目标里的图标也算。
      if (!clicked.includes(item)) clicked.push(item);
      pendingClick = event;
    }
    // 页面可能先换掉目标或阻止冒泡。两种情况都只完成这次点击一次。
    if (pendingClick === event) window.setTimeout(() => finishClick(event), 0);
  }, { capture: true, signal });
  window.addEventListener('click', finishClick, { signal });
  return read;
}

// 之前使用选择器字符串的示例也共用上面的判断。
export function bindStepEvents(
  rule: StepRule | undefined,
  stepSelector: string | undefined,
  signal: AbortSignal,
  onChange: (matched: boolean) => void,
): () => boolean {
  const getTarget = () => stepSelector ? document.querySelector<HTMLElement>(stepSelector) : null;
  return observeStepRule(rule, getTarget, signal, onChange);
}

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

// 旧练习沿用原入口和相对 selector。
export function bindStepRule(
  rule: LegacyStepRule | undefined,
  scopeSelector: string | undefined,
  button: HTMLButtonElement,
  signal: AbortSignal,
): void {
  const clicked: LegacyStepRule[] = [];

  function find(scope: Element | null, selector?: string): Element | null {
    if (!scope || selector === undefined || scope.matches(selector)) return scope;
    return scope.querySelector(selector);
  }

  function matches(item: LegacyStepRule, scope: Element | null, path: EventTarget[]): boolean {
    if ('rules' in item) {
      let passed = item.type === 'and';
      for (const child of item.rules) {
        // 一次点击可能同时命中两条条件，所以每条都读一次。
        const result = matches(child, scope, path);
        if (item.type === 'and' && !result) passed = false;
        if (item.type === 'or' && result) passed = true;
      }
      return passed;
    }
    if (item.type === 'radio') {
      const name = CSS.escape(item.name);
      const input = find(scope, `input[type="radio"][name="${name}"]:checked`);
      return input instanceof HTMLInputElement && input.value !== '';
    }
    const target = find(scope, item.selector);
    if (item.type === 'click') {
      if (target && path.includes(target) && !clicked.includes(item)) clicked.push(item);
      return clicked.includes(item);
    }
    if (!(target instanceof HTMLInputElement)) return false;
    if (item.type === 'input') return target.value.search(item.pattern) >= 0;
    return (target.type === 'radio' || target.type === 'checkbox') && target.checked === item.checked;
  }

  function update(event?: Event): void {
    const click = event?.type === 'click';
    const path = click ? event.composedPath() : [];
    if (path.includes(button)) return;
    const scope = scopeSelector ? document.querySelector(scopeSelector) : null;
    const passed = !rule || matches(rule, scope, path);
    const field = event?.target;
    if (click && rule && 'rules' in rule && field instanceof HTMLInputElement &&
        (field.type === 'radio' || field.type === 'checkbox')) return;
    button.disabled = !passed;
    button.style.backgroundColor = passed ? nextButtonColors.enabled : nextButtonColors.disabled;
  }

  if (rule) {
    if (rule.type === 'click' || 'rules' in rule) document.addEventListener('click', update, { capture: true, signal });
    if (rule.type === 'input' || 'rules' in rule) document.addEventListener('input', update, { signal });
    if (rule.type === 'checked' || rule.type === 'radio' || 'rules' in rule) document.addEventListener('change', update, { signal });
  }
  update();
}
