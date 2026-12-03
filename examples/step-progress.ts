import {
  bubbleSettings,
  nextButtonColors,
  type ChoiceRule,
  type ControlRule,
  type LegacyStepRule,
  type StepRule,
} from './tips';

export type { StepRule } from './tips';

function inputsIn(target: Element) {
  if (target instanceof HTMLInputElement) return [target];
  return target.querySelectorAll('input');
}

function choiceMatches(rule: ChoiceRule, target: Element): boolean {
  // selector 可以指向一个输入框，也可以指向整组的容器。
  const inputs = inputsIn(target);
  const wantChecked = rule.checked !== false;
  let hasOption = false;
  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    // 空 value 是占位项，即使默认勾选也跳过。
    if (input.type !== rule.type || input.value === '') continue;
    if (rule.name !== undefined && input.name !== rule.name) continue;
    hasOption = true;
    if (input.checked) return wantChecked;
  }
  // 走到这里，所有有效项都未选。只有明确要求取消勾选的步骤才通过。
  return hasOption && !wantChecked;
}

function sharesRadioGroup(target: Element, field: HTMLInputElement): boolean {
  if (field.type !== 'radio' || !field.name) return false;
  const inputs = inputsIn(target);
  for (let i = 0; i < inputs.length; i++) {
    const radio = inputs[i];
    if (radio.type === 'radio' && radio.name === field.name && radio.form === field.form) return true;
  }
  return false;
}

function targetOf(item: ControlRule, stepSelector: string | undefined): Element | null {
  // 组合条件可指定自己的控件，其余条件沿用这一步原有的 selector。
  const selector = item.target ?? stepSelector;
  return selector ? document.querySelector(selector) : null;
}

function matchesRule(item: StepRule, stepSelector: string | undefined, clicked: ControlRule[]): boolean {
  if ('rules' in item) {
    // AND 有一项失败就结束，OR 有一项成功就结束。
    if (item.rules.length < 2) return false;
    for (const child of item.rules) {
      const passed = matchesRule(child, stepSelector, clicked);
      if (item.type === 'and' && !passed) return false;
      if (item.type === 'or' && passed) return true;
    }
    return item.type === 'and';
  }
  if (item.type === 'click') return clicked.includes(item);
  const target = targetOf(item, stepSelector);
  if (!target) return false;
  if (item.type === 'input') {
    if (!(target instanceof HTMLInputElement)) return false;
    if (target.type === 'radio' || target.type === 'checkbox') return false;
    // 找到匹配返回字符位置，找不到返回 -1。第 5 步的正则是 /\S/。
    return target.value.search(item.pattern) >= 0;
  }
  return choiceMatches(item, target);
}

export function bindStepEvents(
  rule: StepRule | undefined,
  stepSelector: string | undefined,
  signal: AbortSignal,
  onChange: (matched: boolean) => void,
): () => boolean {
  if (!rule) return () => true;

  // 只收集当前步骤列出的条件，下一步会重新绑定。
  const clickRules: ControlRule[] = [];
  const textRules: ControlRule[] = [];
  const choiceRules: ChoiceRule[] = [];
  const clicked: ControlRule[] = [];

  function collect(item: StepRule): void {
    if ('rules' in item) {
      for (const child of item.rules) collect(child);
      return;
    }
    if (item.type === 'click') clickRules.push(item);
    else if (item.type === 'input') textRules.push(item);
    else choiceRules.push(item);
  }
  collect(rule);

  const read = () => matchesRule(rule, stepSelector, clicked);
  let lastResult = read();
  function check(): void {
    lastResult = read();
    onChange(lastResult);
  }

  if (textRules.length) {
    window.addEventListener('input', event => {
      for (const item of textRules) {
        if (targetOf(item, stepSelector) === event.target) {
          check();
          return;
        }
      }
    }, { signal });
  }

  if (choiceRules.length) {
    window.addEventListener('change', event => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement)) return;
      for (const item of choiceRules) {
        if (field.type !== item.type || (item.name !== undefined && field.name !== item.name)) continue;
        const target = targetOf(item, stepSelector);
        if (!target) continue;
        // 浏览器也会因容器外的同组 radio 被选中而取消这里的勾选。
        if (target.contains(field) || (sharesRadioGroup(target, field) && read() !== lastResult)) {
          check();
          return;
        }
      }
    }, { signal });
  }

  if (clickRules.length) {
    // 捕获时记住点中的目标。页面的点击处理可能会换掉这个按钮。
    let matchedClick: Event | undefined;
    window.addEventListener('click', event => {
      for (const item of clickRules) {
        const target = targetOf(item, stepSelector);
        if (target && event.composedPath().includes(target)) {
          if (!clicked.includes(item)) clicked.push(item);
          matchedClick = event;
        }
      }
    }, { capture: true, signal });
    // 冒泡到 window 时页面已处理点击，这时才通知引导向前走。
    window.addEventListener('click', event => {
      if (event === matchedClick) {
        matchedClick = undefined;
        check();
      }
    }, { signal });
  }
  return read;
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
