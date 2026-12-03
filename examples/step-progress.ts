export type StepRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; pattern: RegExp; target?: string }
  | { type: 'radio' | 'checkbox'; name?: string; checked?: boolean; target?: string }
  | { type: 'and' | 'or'; rules: StepRule[] };

export function observeStepRule(
  rule: StepRule | undefined,
  getStepTarget: () => HTMLElement | null,
  signal: AbortSignal,
  report: (matched: boolean, userAction: boolean) => void,
): () => boolean {
  if (!rule) return () => true;
  const formChecks: Array<(form: HTMLFormElement) => boolean> = [];

  function listen(type: string, handler: (event: Event) => void, capture = false): void {
    window.addEventListener(type, handler, { capture, signal });
  }

  function publish(matched: boolean, userAction: boolean): void {
    lastMatched = matched;
    report(matched, userAction);
  }

  // click 时页面也可能改 DOM，reset 时浏览器还没还原值。这两处要读事件处理后的状态。
  function afterEvent(userAction: boolean): void {
    requestAnimationFrame(() => {
      if (!signal.aborted) publish(read(), userAction);
    });
  }

  function watch(item: StepRule): () => boolean {
    if ('rules' in item) {
      if (item.rules.length < 2) return () => false;
      const checks = item.rules.map(watch);
      return item.type === 'and'
        ? () => checks.every(check => check())
        : () => checks.some(check => check());
    }

    const target = (): HTMLElement | null => item.target === undefined
      ? getStepTarget()
      : document.querySelector<HTMLElement>(item.target);

    if (item.type === 'click') {
      let clicked = false;
      listen('click', event => {
        const element = target();
        if (!element || !event.composedPath().includes(element)) return;
        clicked = true;
        afterEvent(true);
      }, true);
      return () => clicked;
    }

    if (item.type === 'input') {
      const textInput = (): HTMLInputElement | null => {
        const field = target();
        return field instanceof HTMLInputElement && field.type !== 'radio' && field.type !== 'checkbox'
          ? field : null;
      };
      formChecks.push(form => textInput()?.form === form);

      let composing: EventTarget | null = null;
      listen('compositionstart', event => {
        if (event.target !== textInput()) return;
        composing = event.target;
        publish(read(), false);
      });
      listen('compositionend', event => {
        if (event.target !== textInput()) return;
        composing = null;
        publish(read(), true);
      });
      listen('input', event => {
        if (event.target !== textInput()) return;
        if (event instanceof InputEvent && event.isComposing) composing = event.target;
        publish(read(), composing !== event.target);
      });
      return () => {
        const input = textInput();
        return input !== null && input !== composing && input.value.search(item.pattern) !== -1;
      };
    }

    const inputs = (): HTMLInputElement[] => {
      const scope = target();
      if (!scope) return [];
      const fields = scope instanceof HTMLInputElement
        ? [scope]
        : Array.from(scope.querySelectorAll('input'));
      return fields.filter(field => field.type === item.type
        && (item.name === undefined || field.name === item.name));
    };

    formChecks.push(form => inputs().some(input => input.form === form));

    listen('change', event => {
      const field = event.target;
      if (!(field instanceof HTMLInputElement) || field.type !== item.type) return;
      const group = inputs();
      if (group.includes(field)) {
        publish(read(), true);
      } else if (field.type === 'radio' && field.name !== ''
        && group.some(input => input.form === field.form && input.name === field.name)) {
        // 同一表单中的另一颗 radio 也可能取消当前目标的选中状态。
        const matched = read();
        publish(matched, matched !== lastMatched);
      }
    });

    return () => {
      const options = inputs().filter(input => input.value !== '');
      return options.length > 0 && options.some(input => input.checked) === (item.checked ?? true);
    };
  }

  const read = watch(rule);
  let lastMatched = read();
  if (formChecks.length > 0) {
    listen('reset', event => {
      const form = event.target;
      if (form instanceof HTMLFormElement && formChecks.some(check => check(form))) {
        afterEvent(false);
      }
    }, true);
  }
  return read;
}
