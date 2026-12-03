export type ChoiceRule = { type: 'radio' | 'checkbox'; name?: string; checked?: boolean; target?: string };
export type ControlRule =
  | { type: 'click'; target?: string }
  | { type: 'input'; pattern: RegExp; target?: string }
  | ChoiceRule;

export type StepRule = ControlRule | { type: 'and' | 'or'; rules: StepRule[] };

export type Steps = {
  id: number;
  title: string;
  message: string;
  selector?: string;
  maskEnable: boolean;
  spotlightEnable: boolean;
  isbubbleOnLeft?: boolean;
  isbubbleOnRight?: boolean;
  isbubbleOnAbove?: boolean;
  isbubbleOnBelow?: boolean;
  advanceOn: 'nextButton' | 'ruleMatch';
  rule?: StepRule;
};

export const nextButtonColors = {
  enabled: 'rgb(88 161 255)',
  disabled: 'gray',
};

export const bubbleSettings = {
  width: 'min(280px, calc(100vw - 24px))',
  tip: 8,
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
