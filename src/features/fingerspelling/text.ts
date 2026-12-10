// Applying recognised signs to the text being spelled.

export interface SpellState {
  text: string;
  /** Previous texts, for undo. */
  history: string[];
}

export const EMPTY_SPELL: SpellState = { text: "", history: [] };

/** Apply one accepted sign. "space" and "del" are the dataset's control signs. */
export function applySign(state: SpellState, sign: string): SpellState {
  if (sign === "del") return state.text ? edit(state, state.text.slice(0, -1)) : state;
  if (sign === "space") return state.text && !state.text.endsWith(" ") ? edit(state, state.text + " ") : state;
  if (/^[A-Z]$/.test(sign)) return edit(state, state.text + sign);
  return state;
}

export function edit(state: SpellState, text: string): SpellState {
  if (text === state.text) return state;
  return { text, history: [...state.history.slice(-99), state.text] };
}

export function undo(state: SpellState): SpellState {
  if (!state.history.length) return state;
  return { text: state.history[state.history.length - 1], history: state.history.slice(0, -1) };
}

export function countWords(text: string) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/** Characters per minute over the time spent spelling. */
export function lettersPerMinute(letters: number, ms: number) {
  return ms > 0 ? (letters / ms) * 60000 : 0;
}
