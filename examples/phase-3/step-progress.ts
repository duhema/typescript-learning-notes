import { tutorialTips } from './tips.js';

// 面板在页面上，就表示这一轮正在运行。
function findPanel(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-demo-tutorial-panel]');
}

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
  if (!isTutorialPage(window.location.href) || findPanel()) return;
  startTutorial(endTutorial);
}

// Start 创建本轮的面板，步骤编号从头开始。
function startTutorial(endRun: () => void): void {
  const panel = document.createElement('section');
  panel.dataset.demoTutorialPanel = '';
  panel.setAttribute('aria-label', tutorialTips.panelLabel);

  const message = document.createElement('p');
  const next = document.createElement('button');
  const closeButton = document.createElement('button');
  next.type = 'button';
  closeButton.type = 'button';
  closeButton.textContent = tutorialTips.close;
  let index = 0;
  const last = tutorialTips.messages.length - 1;

  function showStep(): void {
    message.textContent = tutorialTips.messages[index];
    next.textContent = index === last ? tutorialTips.finish : tutorialTips.next;
  }

  // 这是本轮自己创建的面板。两个按钮的点击都由面板接收。
  panel.onclick = event => {
    const target = event.target;
    if (!(target instanceof Node) || !panel.isConnected) return;
    if (closeButton.contains(target)) {
      endRun();
      return;
    }
    if (!next.contains(target)) return;
    if (index === last) {
      endRun();
      return;
    }
    index++;
    showStep();
  };

  showStep();
  panel.append(message, next, closeButton);
  document.body.append(panel);
}

// 「終了」、「閉じる」和宿主主动结束都使用这里。
export function endTutorial(): void {
  const panel = findPanel();
  if (!panel) return;
  panel.onclick = null;
  panel.remove();
}
