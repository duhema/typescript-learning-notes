export type StepRule =
  | { type: 'click'; selector?: string }
  | { type: 'checked'; checked: boolean; selector?: string }
  | { type: 'radio'; name: string }
  | { type: 'input'; pattern: RegExp; selector?: string }
  | { type: 'and' | 'or'; rules: readonly [StepRule, StepRule, ...StepRule[]] };

const findControl = (scope: Element | null, selector?: string): Element | null => {
  if (scope === null || selector === undefined || scope.matches(selector)) {
    return scope;
  }
  return scope.querySelector(selector);
};

const isCheckable = (control: EventTarget | null): control is HTMLInputElement =>
  control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio');

export const bindStepRule = (
  rule: StepRule | undefined,
  scopeSelector: string | undefined,
  button: HTMLButtonElement,
  signal: AbortSignal,
): void => {
  const clicked = new Set<StepRule>();

  // 先给本次点击命中的每一条条件做标记。即使同一组的其他条件还没满足，这次点击也算数。
  const rememberClick = (item: StepRule, scope: Element | null, path: EventTarget[]): void => {
    if ('rules' in item) {
      item.rules.forEach((child) => rememberClick(child, scope, path));
    } else if (item.type === 'click') {
      const control = findControl(scope, item.selector);
      if (control !== null && path.includes(control)) {
        clicked.add(item);
      }
    }
  };

  const matchesRule = (item: StepRule, scope: Element | null): boolean => {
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
    button.style.backgroundColor = enabled ? 'rgb(88 161 255)' : 'gray';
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
