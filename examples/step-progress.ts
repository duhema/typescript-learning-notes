import {
  bubbleSettings,
  nextButtonColors,
  type ChoiceRule,
  type ControlRule,
  type LegacyStepRule,
  type StepRule,
} from './tips';

export type { StepRule } from './tips';

export function bindStepEvents(
  rule: StepRule | undefined,
  stepSelector: string | undefined,
  signal: AbortSignal,
  onChange: (matched: boolean) => void,
): () => boolean {
  if (!rule) return () => true;

  function targetOf(item: ControlRule): Element | null {
    const selector = item.target ?? stepSelector;
    return selector ? document.querySelector(selector) : null;
  }

  function optionsOf(item: ChoiceRule): HTMLInputElement[] {
    const target = targetOf(item);
    if (!target) return [];
    const fields = target instanceof HTMLInputElement
      ? [target]
      : Array.from(target.querySelectorAll('input'));
    return fields.filter(field =>
      field.type === item.type && (item.name === undefined || field.name === item.name)
    );
  }

  const clicked = new Set<ControlRule>();
  function matches(item: StepRule): boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return false;
      return item.type === 'and' ? item.rules.every(matches) : item.rules.some(matches);
    }
    if (item.type === 'click') return clicked.has(item);
    if (item.type === 'input') {
      const input = targetOf(item);
      if (!(input instanceof HTMLInputElement) || input.type === 'radio' || input.type === 'checkbox') return false;
      return input.value.search(item.pattern) !== -1;
    }
    const options = optionsOf(item).filter(field => field.value !== '');
    return options.length > 0 && options.some(field => field.checked) === (item.checked ?? true);
  }

  const read = () => matches(rule);
  const controls: ControlRule[] = [];
  function collect(item: StepRule): void {
    if ('rules' in item) item.rules.forEach(collect);
    else controls.push(item);
  }
  collect(rule);

  let lastResult = read();
  function check(): void {
    lastResult = read();
    onChange(lastResult);
  }

  const textRules = controls.filter(item => item.type === 'input');
  if (textRules.length) {
    window.addEventListener('input', event => {
      if (textRules.some(item => targetOf(item) === event.target)) check();
    }, { signal });
  }

  const clickRules = controls.filter(item => item.type === 'click');
  if (clickRules.length) {
    // 先记下点中的目标。页面处理点击后，事件冒泡到 window 时再推进。
    const targetClicks = new WeakSet<Event>();
    window.addEventListener('click', event => {
      const path = event.composedPath();
      for (const item of clickRules) {
        const target = targetOf(item);
        if (target && path.includes(target)) {
          clicked.add(item);
          targetClicks.add(event);
        }
      }
    }, { capture: true, signal });
    window.addEventListener('click', event => {
      if (targetClicks.delete(event)) check();
    }, { signal });
  }

  const choices = controls.filter((item): item is ChoiceRule =>
    item.type === 'radio' || item.type === 'checkbox'
  );
  if (choices.length) {
    window.addEventListener('change', event => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement)) return;
      const groups = choices.map(optionsOf);
      if (groups.some(group => group.includes(field))) {
        check();
        return;
      }
      // 目标以外的同组 radio 也能取消目标的选中状态。
      if (field.type !== 'radio' || field.name === '') return;
      const sameGroup = groups.some(group =>
        group.some(option => option.type === 'radio' && option.name === field.name && option.form === field.form)
      );
      if (sameGroup && read() !== lastResult) check();
    }, { signal });
  }
  return read;
}

type BubbleParts = { bubble: HTMLDivElement; arrow: HTMLSpanElement };
type StepBubble = BubbleParts & { mask: SVGSVGElement };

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

export function positionBubble(target: HTMLElement | null, { bubble, arrow }: BubbleParts): 'placed' | 'no-space' | void {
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
  return 'placed';
}

export function resizeBubble(box: HTMLElement, target: HTMLElement | null, parts: StepBubble): void {
  const { bubble, mask } = parts;
  if (bubble.parentNode === box) {
    if (positionBubble(target, parts) === 'no-space') box.replaceChildren();
    return;
  }

  // 上次缩放已清空容器。先挂回原气泡量尺寸，能放下时再挂回原遮罩。
  box.append(bubble);
  if (positionBubble(target, parts) === 'placed') box.prepend(mask);
  else bubble.remove();
}

// 兼容独立旧练习的配置和入口。
const findControl = (scope: Element | null, selector?: string): Element | null => {
  if (scope === null || selector === undefined || scope.matches(selector)) {
    return scope;
  }
  return scope.querySelector(selector);
};

const isCheckable = (control: EventTarget | null): control is HTMLInputElement =>
  control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio');

export const bindStepRule = (
  rule: LegacyStepRule | undefined,
  scopeSelector: string | undefined,
  button: HTMLButtonElement,
  signal: AbortSignal,
): void => {
  const clicked = new Set<LegacyStepRule>();

  // 先给本次点击命中的每一条条件做标记。即使同一组的其他条件还没满足，这次点击也算数。
  const rememberClick = (item: LegacyStepRule, scope: Element | null, path: EventTarget[]): void => {
    if ('rules' in item) {
      item.rules.forEach((child) => rememberClick(child, scope, path));
    } else if (item.type === 'click') {
      const control = findControl(scope, item.selector);
      if (control !== null && path.includes(control)) {
        clicked.add(item);
      }
    }
  };

  const matchesRule = (item: LegacyStepRule, scope: Element | null): boolean => {
    switch (item.type) {
      case 'and':
        return item.rules.every((child) => matchesRule(child, scope));
      case 'or':
        return item.rules.some((child) => matchesRule(child, scope));
      case 'click':
        return clicked.has(item);
      case 'radio': {
        const selector = `input[type="radio"][name="${CSS.escape(item.name)}"]:checked`;
        const selected = findControl(scope, selector);
        return selected instanceof HTMLInputElement && selected.value !== '';
      }
      case 'checked': {
        const input = findControl(scope, item.selector);
        return isCheckable(input) && input.checked === item.checked;
      }
      case 'input': {
        const input = findControl(scope, item.selector);
        return input instanceof HTMLInputElement && input.value.search(item.pattern) !== -1;
      }
    }
  };

  const getScope = (): Element | null =>
    scopeSelector ? document.querySelector(scopeSelector) : null;

  const updateButton = (): void => {
    const enabled = rule === undefined || matchesRule(rule, getScope());
    button.disabled = !enabled;
    button.style.backgroundColor = enabled ? nextButtonColors.enabled : nextButtonColors.disabled;
  };

  if (rule !== undefined) {
    if (rule.type === 'click' || 'rules' in rule) {
      document.addEventListener('click', event => {
        const path = event.composedPath();
        if (path.includes(button)) return;
        rememberClick(rule, getScope(), path);
        if (rule.type === 'click' || !isCheckable(event.target)) updateButton();
      }, { capture: true, signal });
    }
    if (rule.type === 'input' || 'rules' in rule) {
      document.addEventListener('input', updateButton, { signal });
    }
    if (rule.type === 'checked' || rule.type === 'radio' || 'rules' in rule) {
      document.addEventListener('change', updateButton, { signal });
    }
  }
  updateButton();
};
