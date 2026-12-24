'use strict';

const STORAGE_KEY = 'calculator-history';
const HISTORY_LIMIT = 50;
const MAX_DIGITS = 15;
// Operators use typographic symbols, so ASCII "-" always means a negative sign.
const OPERATORS = ['+', '−', '×', '÷'];
const KEY_OPERATORS = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const NUMBER = /^-?\d+(\.\d*)?(e[+-]?\d+)?%?$/;

const $ = (id) => document.getElementById(id);

let tokens = [];          // e.g. ['200', '×', '10%']
let evaluated = null;     // expression just calculated, or null
let history = [];

const last = () => tokens[tokens.length - 1];
const isOperator = (token) => OPERATORS.includes(token);
const setLast = (value) => { tokens[tokens.length - 1] = value; };

/* ---------- Math (no eval) ---------- */
function decimalPlaces(n) {
  const [mantissa, exponent = 0] = String(n).split('e');
  return Math.max(0, (mantissa.split('.')[1] || '').length - Number(exponent));
}

function addExact(a, b) {
  const places = Math.max(decimalPlaces(a), decimalPlaces(b));
  return places <= 100 ? Number((a + b).toFixed(places)) : a + b;
}

function round(n) {
  return Number(n.toPrecision(15));
}

function toNumber(token) {
  if (!NUMBER.test(token)) throw new Error('Finish the expression first.');
  const value = Number(token.replace('%', ''));
  return token.endsWith('%') ? value / 100 : value;
}

function evaluate(list) {
  if (!list.length) throw new Error('Enter a calculation first.');
  if (list.length % 2 === 0) throw new Error('Finish the expression first.');

  // First pass handles × and ÷; the terms left over are then added.
  const terms = [toNumber(list[0])];
  for (let i = 1; i < list.length; i += 2) {
    const operator = list[i];
    const value = toNumber(list[i + 1]);
    if (!isOperator(operator)) throw new Error('Invalid expression.');
    if (operator === '÷' && value === 0) throw new Error('Cannot divide by zero.');

    if (operator === '×') terms.push(terms.pop() * value);
    else if (operator === '÷') terms.push(terms.pop() / value);
    else terms.push(operator === '−' ? -value : value);
  }
  const total = terms.map(round).reduce(addExact);
  if (!Number.isFinite(total)) throw new Error('That result is too large.');
  return round(total);
}

/* ---------- Input ---------- */
function startNumber() {
  if (evaluated) clearCalculator();
}

function appendNumber(digit) {
  startNumber();
  const current = last();
  if (current === undefined || isOperator(current)) tokens.push(digit);
  else if (/[%e]/.test(current)) return showError('Add an operator first.');
  else if (current === '0' || current === '-0') setLast(current.slice(0, -1) + digit);
  else if (current.replace(/\D/g, '').length >= MAX_DIGITS) {
    return showError(`Numbers are limited to ${MAX_DIGITS} digits.`);
  } else setLast(current + digit);
  updateDisplay();
}

function appendDecimal() {
  startNumber();
  const current = last();
  if (current === undefined || isOperator(current)) tokens.push('0.');
  else if (current === '-') setLast('-0.');
  else if (current.includes('.')) return showError('This number already has a decimal point.');
  else if (/[%e]/.test(current)) return showError('Add an operator first.');
  else setLast(current + '.');
  updateDisplay();
}

function appendOperator(operator) {
  evaluated = null;
  if (last() === '-') tokens.pop();   // drop an unfinished negative sign

  if (!tokens.length) {
    if (operator !== '−') {
      updateDisplay();
      return showError('Enter a number first.');
    }
    tokens.push('-');
  } else if (isOperator(last())) {
    // Allow "5 × −3"; otherwise the newest operator replaces the old one.
    if (operator === '−' && (last() === '×' || last() === '÷')) tokens.push('-');
    else setLast(operator);
  } else {
    setLast(last().replace(/\.(?=%?$)/, ''));
    tokens.push(operator);
  }
  updateDisplay();
}

function calculatePercentage() {
  const current = last();
  if (!current || !NUMBER.test(current) || current.endsWith('%')) {
    return showError('Enter a number before %.');
  }
  evaluated = null;
  setLast(current + '%');
  updateDisplay();
}

function toggleSign() {
  evaluated = null;
  const current = last();
  if (current === undefined || isOperator(current)) tokens.push('-');
  else if (current === '-') tokens.pop();
  else setLast(current.startsWith('-') ? current.slice(1) : '-' + current);
  updateDisplay();
}

function deleteLastCharacter() {
  evaluated = null;
  const current = last();
  if (current === undefined) return;
  const shorter = current.includes('e') ? '' : current.slice(0, -1);
  if (shorter) setLast(shorter);
  else tokens.pop();
  updateDisplay();
}

function clearCalculator() {
  tokens = [];
  evaluated = null;
  updateDisplay();
}

function calculateResult() {
  if (evaluated) return;
  try {
    const value = String(evaluate(tokens));
    const expression = [...tokens];
    evaluated = expression;
    tokens = [value];
    saveHistory(expression, value);
    updateDisplay();
  } catch (error) {
    showError(error.message);
  }
}

/* ---------- Display ---------- */
function formatResult(token) {
  if (isOperator(token)) return token;
  return token
    .replace(/^(-?)(\d+)/, (_, sign, whole) => sign + whole.replace(/\B(?=(\d{3})+$)/g, ','))
    .replace(/^-/, '−');
}

function formatExpression(list) {
  return list.map((token, i) =>
    i && token.startsWith('-') ? `(${formatResult(token)})` : formatResult(token)
  ).join(' ');
}

function showError(message) {
  $('error').textContent = message;
}

function updateDisplay() {
  const output = $('result');
  let shown = '0';
  showError('');

  if (evaluated) shown = formatResult(tokens[0]);
  else if (tokens.length) {
    // Live preview ignores a trailing operator or unfinished sign.
    const complete = [...tokens];
    while (complete.length && !NUMBER.test(complete[complete.length - 1])) complete.pop();
    try {
      if (complete.length) shown = formatResult(String(evaluate(complete)));
    } catch {
      shown = '';   // the error is reported when = is pressed
    }
  }
  $('expression').textContent = evaluated
    ? `${formatExpression(evaluated)} =`
    : formatExpression(tokens);
  output.textContent = shown;
  output.classList.toggle('preview', !evaluated && tokens.length > 0);
  output.classList.toggle('long', shown.length > 11);
  output.scrollLeft = output.scrollWidth;
  $('expression').scrollLeft = $('expression').scrollWidth;
}

/* ---------- History ---------- */
function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    history = saved.filter((item) =>
      item && Array.isArray(item.expression) &&
      item.expression.every((t) => typeof t === 'string') &&
      typeof item.result === 'string' && NUMBER.test(item.result)
    ).slice(0, HISTORY_LIMIT);
  } catch {
    history = [];   // storage blocked or data corrupted
  }
}

function storeHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // The calculator still works; history just lasts for this visit.
  }
}

function saveHistory(expression, result) {
  history.unshift({ expression, result, time: new Date().toISOString() });
  history = history.slice(0, HISTORY_LIMIT);
  storeHistory();
  renderHistory();
}

function historyButton(text, className, label, index, type) {
  const button = document.createElement('button');
  button.textContent = text;
  button.className = className;
  button.setAttribute('aria-label', `${label} ${text}`);
  button.addEventListener('click', () => reuseHistoryItem(index, type));
  return button;
}

function renderHistory() {
  const items = history.map((item, index) => {
    const li = document.createElement('li');
    const time = document.createElement('time');
    time.dateTime = item.time;
    time.textContent = new Date(item.time).toLocaleString();
    li.append(
      historyButton(formatExpression(item.expression), 'past', 'Reuse expression', index, 'expression'),
      historyButton(formatResult(item.result), 'answer', 'Reuse result', index, 'result'),
      time
    );
    return li;
  });
  $('history-list').replaceChildren(...items);
  $('empty').hidden = history.length > 0;
  $('clear-history').disabled = history.length === 0;
}

function reuseHistoryItem(index, type) {
  const item = history[index];
  if (type === 'expression') {
    tokens = [...item.expression];
  } else {
    if (last() === '-') tokens.pop();
    if (!evaluated && isOperator(last())) tokens.push(item.result);
    else tokens = [item.result];
  }
  evaluated = null;
  updateDisplay();
}

let confirmTimer;

function setClearLabel(confirming) {
  $('clear-history').textContent = confirming ? 'Tap again to delete all' : 'Clear history';
}

function clearHistory() {
  const button = $('clear-history');
  clearTimeout(confirmTimer);
  if (button.textContent !== 'Tap again to delete all') {
    setClearLabel(true);
    confirmTimer = setTimeout(() => setClearLabel(false), 4000);
    return;
  }
  setClearLabel(false);
  history = [];
  storeHistory();
  renderHistory();
}

/* ---------- Events ---------- */
function handleInput(key) {
  if (/^\d$/.test(key)) appendNumber(key);
  else if (KEY_OPERATORS[key]) appendOperator(KEY_OPERATORS[key]);
  else if (key === '.') appendDecimal();
  else if (key === '%') calculatePercentage();
  else if (key === 'sign') toggleSign();
  else if (key === '=' || key === 'Enter') calculateResult();
  else if (key === 'Backspace') deleteLastCharacter();
  else if (key === 'Escape') clearCalculator();
  else return false;
  return true;
}

function handleKeyboardInput(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  // Enter on a Tab-focused button should press that button.
  if (event.key === 'Enter' && event.target.closest('button')) return;
  if (!handleInput(event.key)) return;
  event.preventDefault();

  const name = event.key === 'Enter' ? '=' : event.key;
  const button = document.querySelector(`[data-key="${name}"]`);
  if (button) {
    button.classList.add('pressed');
    setTimeout(() => button.classList.remove('pressed'), 120);
  }
}

$('keys').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) handleInput(button.dataset.key);
});
// Mouse clicks shouldn't move focus, so Enter still means "calculate".
document.addEventListener('mousedown', (event) => {
  if (event.target.closest('button')) event.preventDefault();
});
document.addEventListener('keydown', handleKeyboardInput);
$('clear-history').addEventListener('click', clearHistory);

loadHistory();
renderHistory();
updateDisplay();
