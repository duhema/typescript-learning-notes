type ChoiceRule = { type: 'radio' | 'checkbox'; name?: string; checked?: boolean; target?: string };
type ControlRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; pattern: RegExp; target?: string }
  | ChoiceRule;

export type StepRule = ControlRule | { type: 'and' | 'or'; rules: StepRule[] };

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
