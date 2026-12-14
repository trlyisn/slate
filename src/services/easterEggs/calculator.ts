export type CalculatorOperator = '+' | '-' | '*' | '/';

export type CalculatorKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '.'
  | 'AC'
  | '+/-'
  | '%'
  | '+'
  | '-'
  | '*'
  | '/'
  | '=';

export interface CalculatorState {
  display: string;
  accumulator: number | null;
  pendingOp: CalculatorOperator | null;
  waitingForOperand: boolean;
}

export const initialCalculatorState: CalculatorState = {
  display: '0',
  accumulator: null,
  pendingOp: null,
  waitingForOperand: false,
};

function formatResult(value: number): string {
  if (!Number.isFinite(value)) return 'Error';
  const rounded = Number(value.toPrecision(12));
  const str = String(rounded);
  return str.length > 12 ? rounded.toExponential(5) : str;
}

function applyOperator(left: number, op: CalculatorOperator, right: number): number {
  switch (op) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '*':
      return left * right;
    case '/':
      return right === 0 ? NaN : left / right;
  }
}

export function pressCalculatorKey(
  state: CalculatorState,
  key: CalculatorKey,
): { state: CalculatorState; triggeredSecretExit: boolean } {
  if (key === 'AC') {
    return { state: { ...initialCalculatorState }, triggeredSecretExit: false };
  }

  if (key === '+/-') {
    if (state.display === '0' || state.display === 'Error') {
      return { state, triggeredSecretExit: false };
    }
    const next = state.display.startsWith('-')
      ? state.display.slice(1)
      : `-${state.display}`;
    return { state: { ...state, display: next }, triggeredSecretExit: false };
  }

  if (key === '%') {
    const val = Number(state.display);
    if (!Number.isFinite(val)) return { state, triggeredSecretExit: false };
    return {
      state: { ...state, display: formatResult(val / 100) },
      triggeredSecretExit: false,
    };
  }

  if (key === '.') {
    if (state.waitingForOperand || state.display === 'Error') {
      return {
        state: { ...state, display: '0.', waitingForOperand: false },
        triggeredSecretExit: false,
      };
    }
    if (state.display.includes('.')) {
      return { state, triggeredSecretExit: false };
    }
    return {
      state: { ...state, display: `${state.display}.` },
      triggeredSecretExit: false,
    };
  }

  if (/^\d$/.test(key)) {
    if (state.waitingForOperand || state.display === '0' || state.display === 'Error') {
      return {
        state: { ...state, display: key, waitingForOperand: false },
        triggeredSecretExit: false,
      };
    }
    if (state.display.replace('-', '').length >= 10) {
      return { state, triggeredSecretExit: false };
    }
    return {
      state: { ...state, display: `${state.display}${key}` },
      triggeredSecretExit: false,
    };
  }

  if (key === '=') {
    if (!state.pendingOp && state.display === '1337') {
      return { state: { ...initialCalculatorState }, triggeredSecretExit: true };
    }
    if (state.pendingOp && state.accumulator !== null) {
      const right = Number(state.display);
      const nextDisplay = formatResult(applyOperator(state.accumulator, state.pendingOp, right));
      return {
        state: {
          display: nextDisplay,
          accumulator: null,
          pendingOp: null,
          waitingForOperand: true,
        },
        triggeredSecretExit: false,
      };
    }
    return { state, triggeredSecretExit: false };
  }

  // Binary operator
  if (key !== '+' && key !== '-' && key !== '*' && key !== '/') {
    return { state, triggeredSecretExit: false };
  }
  const currentVal = Number(state.display);
  if (state.accumulator === null) {
    return {
      state: {
        ...state,
        accumulator: Number.isFinite(currentVal) ? currentVal : 0,
        pendingOp: key,
        waitingForOperand: true,
      },
      triggeredSecretExit: false,
    };
  }

  if (state.waitingForOperand) {
    return {
      state: { ...state, pendingOp: key },
      triggeredSecretExit: false,
    };
  }

  const op = state.pendingOp ?? key;
  const computed = applyOperator(state.accumulator, op, currentVal);
  return {
    state: {
      display: formatResult(computed),
      accumulator: Number.isFinite(computed) ? computed : null,
      pendingOp: key,
      waitingForOperand: true,
    },
    triggeredSecretExit: false,
  };
}
