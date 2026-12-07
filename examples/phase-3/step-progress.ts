import { tutorialTips } from './tips.js';

// 只在引导运行期间有值。面板和监听都属于这一轮。
let current: { panel: HTMLElement; events: AbortController } | undefined;

export function isTutorialPage(href: string): boolean {
  const page = new URL(href);
  const allowed = new URL(tutorialTips.pageUrl);
  return page.origin === allowed.origin && page.pathname === allowed.pathname;
}

// Set 只在允许的页面登记启动入口，返回的函数供宿主卸载整项功能时调用。
export function setTutorial(): () => void {
  if (isTutorialPage(window.location.href)) {
    document.addEventListener('click', onStartClick);
  }
  return () => {
    document.removeEventListener('click', onStartClick);
    endTutorial();
  };
}

function onStartClick(event: MouseEvent): void {
  const element = event.target;
  if (!(element instanceof Element) || !element.closest(tutorialTips.startSelector)) return;
  if (current || !isTutorialPage(window.location.href)) return;
  startTutorial();
}

// Start 创建本轮的面板，步骤编号从头开始。
function startTutorial(): void {
  const panel = document.createElement('section');
  panel.dataset.demoTutorialPanel = '';
  panel.setAttribute('aria-label', tutorialTips.panelLabel);
  const events = new AbortController();
  current = { panel, events };

  const message = document.createElement('p');
  const next = document.createElement('button');
  const close = document.createElement('button');
  next.type = 'button';
  close.type = 'button';
  close.textContent = tutorialTips.close;
  let index = 0;
  const last = tutorialTips.messages.length - 1;

  function showStep(): void {
    message.textContent = tutorialTips.messages[index];
    next.textContent = index === last ? tutorialTips.finish : tutorialTips.next;
  }

  next.addEventListener('click', () => {
    if (index === last) {
      endTutorial();
      return;
    }
    index++;
    showStep();
  }, { signal: events.signal });
  close.addEventListener('click', endTutorial, { signal: events.signal });

  showStep();
  panel.append(message, next, close);
  document.body.append(panel);
}

// 「終了」和「閉じる」共用 End。清掉本轮，页面上的启动按钮可以再次使用。
export function endTutorial(): void {
  if (!current) return;
  current.events.abort();
  current.panel.remove();
  current = undefined;
}
