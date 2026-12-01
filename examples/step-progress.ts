export type StepRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; target?: string; pattern: RegExp }
  | { type: 'and' | 'or'; rules: readonly [StepRule, StepRule, ...StepRule[]] };

export type StepProgress =
  | { advanceOn: 'nextButton'; rule?: StepRule }
  | { advanceOn: 'ruleMatch'; rule: StepRule };

type UpdateReason = 'enter' | 'refresh' | 'action';

export function observeStepRule(
  rule: StepRule | undefined,
  getStepTarget: () => HTMLElement | null,
  signal: AbortSignal,
  report: (matched: boolean, reason: UpdateReason) => void,
): () => boolean {
  let timer: number | undefined;
  let actionPending = false;

  function listen(type: string, handler: (event: Event) => void): void {
    document.addEventListener(type, handler, { capture: true, signal });
  }

  // 先报告当前状态。等页面处理完本轮事件，再复查并报告这次操作的结果。
  function refresh(action: boolean): void {
    report(read(), 'refresh');
    actionPending ||= action;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (signal.aborted) return;
      const reason = actionPending ? 'action' : 'refresh';
      actionPending = false;
      report(read(), reason);
    }, 0);
  }

  function compile(item: StepRule): () => boolean {
    if ('rules' in item) {
      const children = item.rules.map(compile);
      return item.type === 'and'
        ? () => children.every(test => test())
        : () => children.some(test => test());
    }
    const control = (): HTMLElement | null => item.target === undefined
      ? getStepTarget()
      : document.querySelector<HTMLElement>(item.target);

    switch (item.type) {
      case 'click': {
        let clicked = false;
        listen('click', event => {
          const target = control();
          if (target !== null && event.composedPath().includes(target)) {
            clicked = true;
            refresh(true);
          }
        });
        return () => clicked;
      }
      case 'input': {
        let composing: EventTarget | null = null;
        listen('input', event => {
          const input = control();
          if (!(input instanceof HTMLInputElement) || event.target !== input) return;
          if (event instanceof InputEvent && event.isComposing) composing = input;
          refresh(composing !== input);
        });
        listen('compositionstart', event => {
          if (event.target !== control()) return;
          composing = event.target;
          refresh(false);
        });
        listen('compositionend', event => {
          if (event.target !== control()) return;
          composing = null;
          refresh(true);
        });
        listen('reset', event => {
          const input = control();
          if (input instanceof HTMLInputElement && event.target === input.form) refresh(false);
        });
        return () => {
          const input = control();
          return input instanceof HTMLInputElement && input !== composing
            && input.value.search(item.pattern) !== -1;
        };
      }
    }
  }

  const read = rule === undefined ? () => true : compile(rule);
  signal.addEventListener('abort', () => window.clearTimeout(timer), { once: true });
  report(read(), 'enter');
  return read;
}
