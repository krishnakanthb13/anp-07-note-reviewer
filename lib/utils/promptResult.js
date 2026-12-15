/**
 * Pure prompt-result shape helpers (no app calls).
 *
 * Amplenote resolves a prompt with a single input to that input's scalar
 * value and a prompt with multiple inputs to an array in input order (see
 * the prompt API reference). Prompt types can also wrap values in arrays,
 * so handlers normalize once through these helpers instead of destructuring
 * raw results.
 */

/**
 * Returns the first element when given an array, otherwise the value.
 * @param {*} value
 * @returns {*}
 */
export function toScalar(value) {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Wraps a scalar in an array; returns arrays unchanged.
 * @param {*} value
 * @returns {Array}
 */
export function toArray(value) {
  return Array.isArray(value) ? value : [value];
}
