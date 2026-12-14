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

export interface CalculatorResult {
  state: CalculatorState;
  triggeredSecretExit: boolean;
  triggeredKittenToggle: boolean;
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

function result(
  state: CalculatorState,
  triggeredSecretExit = false,
  triggeredKittenToggle = false,
): CalculatorResult {
  return { state, triggeredSecretExit, triggeredKittenToggle };
}

export function pressCalculatorKey(
  state: CalculatorState,
  key: CalculatorKey,
): CalculatorResult {
  if (key === 'AC') {
    return result({ ...initialCalculatorState });
  }

  if (key === '+/-') {
    if (state.display === '0' || state.display === 'Error') {
      return result(state);
    }
    const next = state.display.startsWith('-')
      ? state.display.slice(1)
      : `-${state.display}`;
    return result({ ...state, display: next });
  }

  if (key === '%') {
    const val = Number(state.display);
    if (!Number.isFinite(val)) return result(state);
    return result({ ...state, display: formatResult(val / 100) });
  }

  if (key === '.') {
    if (state.waitingForOperand || state.display === 'Error') {
      return result({ ...state, display: '0.', waitingForOperand: false });
    }
    if (state.display.includes('.')) {
      return result(state);
    }
    return result({ ...state, display: `${state.display}.` });
  }

  if (/^\d$/.test(key)) {
    if (state.waitingForOperand || state.display === '0' || state.display === 'Error') {
      return result({ ...state, display: key, waitingForOperand: false });
    }
    if (state.display.replace('-', '').length >= 10) {
      return result(state);
    }
    return result({ ...state, display: `${state.display}${key}` });
  }

  if (key === '=') {
    if (!state.pendingOp && state.display === '1337') {
      return result({ ...initialCalculatorState }, true, false);
    }
    // Secret phone-keypad codes: 738 = PET, 228 = CAT
    if (!state.pendingOp && (state.display === '738' || state.display === '228')) {
      return result({ ...initialCalculatorState }, true, true);
    }
    if (state.pendingOp && state.accumulator !== null) {
      const right = Number(state.display);
      const nextDisplay = formatResult(applyOperator(state.accumulator, state.pendingOp, right));
      return result({
        display: nextDisplay,
        accumulator: null,
        pendingOp: null,
        waitingForOperand: true,
      });
    }
    return result(state);
  }

  // Binary operator
  if (key !== '+' && key !== '-' && key !== '*' && key !== '/') {
    return result(state);
  }
  const currentVal = Number(state.display);
  if (state.accumulator === null) {
    return result({
      ...state,
      accumulator: Number.isFinite(currentVal) ? currentVal : 0,
      pendingOp: key,
      waitingForOperand: true,
    });
  }

  if (state.waitingForOperand) {
    return result({ ...state, pendingOp: key });
  }

  const op = state.pendingOp ?? key;
  const computed = applyOperator(state.accumulator, op, currentVal);
  return result({
    display: formatResult(computed),
    accumulator: Number.isFinite(computed) ? computed : null,
    pendingOp: key,
    waitingForOperand: true,
  });
}
