export type ChoiceRule = {
  type: 'radio' | 'checkbox';
  name?: string; // 一个容器里有多组时，只查这个 name。
  checked?: boolean; // 默认要求至少勾一个有值的选项。写 false 表示要求全部取消。
  target?: string; // 只指定这一条条件的控件。省略时沿用本步的 selector。
};

export type ControlRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; pattern: RegExp; target?: string }
  | ChoiceRule;

// 只有当前步骤明确列出多条条件时，才用 and 或 or 组合它们。
export type StepRule = ControlRule | { type: 'and' | 'or'; rules: StepRule[] };

export type Steps = {
  id: number;
  title: string;
  message: string;
  selector?: string; // 本步原有的目标选择器。
  maskEnable: boolean;
  spotlightEnable: boolean;
  isbubbleOnLeft?: boolean;
  isbubbleOnRight?: boolean;
  isbubbleOnAbove?: boolean;
  isbubbleOnBelow?: boolean;
  advanceOn: 'nextButton' | 'ruleMatch'; // 条件通过后，等按钮或自动前进。
  rule?: StepRule; // 本步要检查的条件。说明步骤可以省略。
};

export const nextButtonColors = {
  enabled: 'rgb(88 161 255)',
  disabled: 'gray',
};

export const bubbleSettings = {
  width: 'min(280px, calc(100vw - 24px))',
  tip: 8,
  // 多个方向空间相等时，排在前面的方向优先。
  sideOrder: ['below', 'left', 'above', 'right'] as const,
};

// 这两个步骤演示配置的写法。接入项目时沿用原有的文案、选择器和完整步骤表。
const tips = {
  button: { closeButton: '閉じる', stepButton: '次へ', overButton: '終了' },
  steps: [
    {
      id: 4,
      title: '预览',
      message: '点击预览按钮。',
      selector: '#preview',
      maskEnable: true,
      spotlightEnable: true,
      // 让页面先完成预览点击，再自动进入第 5 步。
      advanceOn: 'ruleMatch',
      rule: { type: 'click' },
    },
    {
      id: 5,
      title: '输入文字',
      message: '输入文字后点「次へ」。',
      selector: '#text',
      maskEnable: true,
      spotlightEnable: true,
      // 正则达标只点亮「次へ」，点按钮后才进入第 6 步。
      advanceOn: 'nextButton',
      rule: { type: 'input', pattern: /\S/ },
    },
  ] satisfies Steps[],
};

export default tips;

// 独立旧练习使用的配置格式。
export type LegacyStepRule =
  | { type: 'click'; selector?: string }
  | { type: 'checked'; checked: boolean; selector?: string }
  | { type: 'radio'; name: string }
  | { type: 'input'; pattern: RegExp; selector?: string }
  | { type: 'and' | 'or'; rules: readonly [LegacyStepRule, LegacyStepRule, ...LegacyStepRule[]] };
