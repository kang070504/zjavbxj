/**
 * Upgraded Premium Glassmorphism Calculator Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const displayCurrent = document.getElementById('display-current');
  const displayFormula = document.getElementById('display-formula');
  const displayContainer = document.getElementById('calculator-display');
  const themeToggle = document.getElementById('theme-toggle');
  const muteToggle = document.getElementById('mute-toggle');
  const scientificToggle = document.getElementById('scientific-toggle');
  const radDegToggle = document.getElementById('rad-deg-toggle');
  const historyToggle = document.getElementById('history-toggle');
  const historyPanel = document.getElementById('history-panel');
  const closeHistory = document.getElementById('close-history');
  const clearHistoryBtn = document.getElementById('clear-history');
  const historyList = document.getElementById('history-list');
  const keypad = document.querySelector('.keypad');
  const sciKeypad = document.getElementById('scientific-keypad');
  const calculator = document.getElementById('calculator');

  // Audio Context (Lazy Initialized)
  let audioCtx = null;

  // Sound FX Player
  function playClickSound() {
    if (document.body.classList.contains('muted')) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(900, audioCtx.currentTime); // High pitch click
      osc.frequency.exponentialRampToValueAtTime(350, audioCtx.currentTime + 0.04);
      
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.04);
    } catch (e) {
      console.warn("Audio feedback not supported or blocked: ", e);
    }
  }

  // Calculator State Variables
  let expression = '0';      // Internal mathematical formula (e.g. 5*sin(30))
  let displayExpr = '0';     // Formula formatted for current display
  let formulaExpr = '';      // Top formula display after evaluation
  let shouldReset = false;   // Reset display on next digit input
  let angleMode = localStorage.getItem('calc_angle_mode') || 'DEG'; // DEG or RAD
  let history = JSON.parse(localStorage.getItem('calc_history')) || [];

  // Theme Management
  const savedTheme = localStorage.getItem('calc_theme');
  if (savedTheme) {
    document.body.className = savedTheme;
  } else {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.body.className = prefersDark ? 'dark-theme' : 'light-theme';
  }

  themeToggle.addEventListener('click', () => {
    if (document.body.classList.contains('dark-theme')) {
      document.body.classList.replace('dark-theme', 'light-theme');
      localStorage.setItem('calc_theme', 'light-theme');
    } else {
      document.body.classList.replace('light-theme', 'dark-theme');
      localStorage.setItem('calc_theme', 'dark-theme');
    }
    playClickSound();
  });

  // Sound Toggle Management
  const savedMute = localStorage.getItem('calc_muted') === 'true';
  if (savedMute) {
    document.body.classList.add('muted');
  }
  
  muteToggle.addEventListener('click', () => {
    const isMuted = document.body.classList.toggle('muted');
    localStorage.setItem('calc_muted', isMuted);
    if (!isMuted) {
      // Play a quick beep to confirm sound is active
      playClickSound();
    }
  });

  // Scientific Mode Toggle
  let isScientific = localStorage.getItem('calc_scientific') === 'true';
  if (isScientific) {
    calculator.classList.add('scientific-mode');
    scientificToggle.classList.add('active');
  }

  scientificToggle.addEventListener('click', () => {
    isScientific = !isScientific;
    calculator.classList.toggle('scientific-mode', isScientific);
    scientificToggle.classList.toggle('active', isScientific);
    localStorage.setItem('calc_scientific', isScientific);
    playClickSound();
  });

  // Angle Mode Toggle (Rad / Deg)
  radDegToggle.textContent = angleMode;
  radDegToggle.addEventListener('click', () => {
    angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
    radDegToggle.textContent = angleMode;
    localStorage.setItem('calc_angle_mode', angleMode);
    playClickSound();
  });

  // Init History List
  renderHistory();

  // History Panel Events
  historyToggle.addEventListener('click', () => {
    historyPanel.classList.add('open');
    playClickSound();
  });

  closeHistory.addEventListener('click', () => {
    historyPanel.classList.remove('open');
    playClickSound();
  });

  // Close history when clicking outside
  document.addEventListener('click', (e) => {
    if (!calculator.contains(e.target) && historyPanel.classList.contains('open')) {
      historyPanel.classList.remove('open');
    }
  });

  // Spotlight Mouse Glow Effect
  calculator.addEventListener('mousemove', (e) => {
    const rect = calculator.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    calculator.style.setProperty('--mx', `${x}px`);
    calculator.style.setProperty('--my', `${y}px`);
  });

  // Display Clipboard Copy
  displayContainer.addEventListener('click', () => {
    const text = displayCurrent.textContent;
    if (text === '0' || text === 'Error') return;
    
    // Unformat commas before copying
    const cleanText = text.replace(/,/g, '');
    navigator.clipboard.writeText(cleanText).then(() => {
      showToast('클립보드에 복사되었습니다!');
      playClickSound();
    }).catch(err => {
      console.error('Clipboard copy failed: ', err);
    });
  });

  function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:16px; height:16px;">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      <span>${message}</span>
    `;
    container.appendChild(toast);
    
    // Auto-remove toast after animation completes
    setTimeout(() => {
      toast.style.animation = 'none'; // reset
      toast.offsetHeight; // trigger reflow
      toast.style.animation = 'toast-in-out 3s forwards';
      setTimeout(() => toast.remove(), 3000);
    }, 2800);
  }

  // Adjust display font size depending on length
  function adjustFontSize() {
    const len = displayCurrent.textContent.length;
    if (len > 18) {
      displayCurrent.style.fontSize = '18px';
    } else if (len > 14) {
      displayCurrent.style.fontSize = '24px';
    } else if (len > 10) {
      displayCurrent.style.fontSize = '32px';
    } else {
      displayCurrent.style.fontSize = '48px';
    }
  }

  // Format numbers for clean rendering
  function formatExpressionForDisplay(expr) {
    if (expr === 'Error' || expr === 'Infinity' || expr === 'NaN') {
      return expr;
    }
    
    // Map internal symbols to display aesthetics
    return expr
      .replace(/\*/g, ' × ')
      .replace(/\//g, ' ÷ ')
      .replace(/\-/g, ' − ')
      .replace(/\+/g, ' + ')
      .replace(/\^/g, '^')
      .replace(/pi/g, 'π')
      .replace(/euler/g, 'e')
      .replace(/sin\(/g, 'sin(')
      .replace(/cos\(/g, 'cos(')
      .replace(/tan\(/g, 'tan(')
      .replace(/log\(/g, 'log(')
      .replace(/ln\(/g, 'ln(')
      .replace(/sqrt\(/g, '√(');
  }

  // Helper to format values with commas (for numeric outputs only)
  function formatNumberWithCommas(numStr) {
    if (isNaN(numStr) || numStr.includes('e') || numStr === 'Infinity' || numStr === '-Infinity') {
      return numStr;
    }
    const parts = numStr.split('.');
    let integerPart = parts[0];
    const decimalPart = parts.length > 1 ? '.' + parts[1] : '';
    integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return integerPart + decimalPart;
  }

  function updateDisplay() {
    displayCurrent.textContent = formatExpressionForDisplay(displayExpr);
    displayFormula.textContent = formatExpressionForDisplay(formulaExpr);
    adjustFontSize();
  }

  // Input Digits/Tokens
  function inputToken(token, displayToken = token) {
    if (expression === '0' || shouldReset) {
      // Overwrite zero or clear display on new input
      if (token === '.') {
        expression = '0.';
        displayExpr = '0.';
      } else {
        expression = token;
        displayExpr = displayToken;
      }
      shouldReset = false;
    } else {
      // Limit length to avoid layout breaks
      if (expression.length < 50) {
        expression += token;
        displayExpr += displayToken;
      }
    }
    updateDisplay();
  }

  // Input Decimal Point
  function inputDecimal() {
    if (shouldReset) {
      expression = '0.';
      displayExpr = '0.';
      shouldReset = false;
      updateDisplay();
      return;
    }

    // Check if the last token is already a decimal or matches numbers containing decimal
    const lastNumberMatch = expression.match(/[0-9.]+$/);
    if (!lastNumberMatch || !lastNumberMatch[0].includes('.')) {
      expression += '.';
      displayExpr += '.';
    }
    updateDisplay();
  }

  // AC Action
  function clearAll() {
    expression = '0';
    displayExpr = '0';
    formulaExpr = '';
    shouldReset = false;
    updateDisplay();
  }

  // Backspace Logic with smart keyword removal
  function handleBackspace() {
    if (shouldReset) {
      clearAll();
      return;
    }

    const functions = ['sin(', 'cos(', 'tan(', 'log(', 'ln(', 'sqrt('];
    let deleted = false;

    // Check if ending with a function keyword
    for (const fn of functions) {
      const dispFn = fn === 'sqrt(' ? '√(' : fn;
      if (expression.endsWith(fn)) {
        expression = expression.slice(0, -fn.length);
        displayExpr = displayExpr.slice(0, -dispFn.length);
        deleted = true;
        break;
      }
    }

    // Check custom variables
    if (!deleted) {
      const vars = [
        { exp: 'pi', disp: 'π' },
        { exp: 'euler', disp: 'e' },
        { exp: 'Ans', disp: 'Ans' }
      ];
      for (const v of vars) {
        if (expression.endsWith(v.exp)) {
          expression = expression.slice(0, -v.exp.length);
          displayExpr = displayExpr.slice(0, -v.disp.length);
          deleted = true;
          break;
        }
      }
    }

    if (!deleted && expression.length > 0) {
      expression = expression.slice(0, -1);
      displayExpr = displayExpr.slice(0, -1);
    }

    if (expression === '') {
      expression = '0';
      displayExpr = '0';
    }

    updateDisplay();
  }

  // +/- Toggle Sign Logic
  function toggleSign() {
    if (shouldReset) {
      expression = '-(' + expression + ')';
      displayExpr = '−(' + displayExpr + ')';
      shouldReset = false;
      updateDisplay();
      return;
    }

    // Toggle negation on last numeric element or wrap formula
    const match = expression.match(/([0-9.]+|pi|euler|Ans)$/);
    if (match) {
      const lastToken = match[0];
      const index = expression.lastIndexOf(lastToken);
      
      // If prepended by a minus sign, remove it
      if (index > 0 && expression[index - 1] === '-' && (index === 1 || /[-+*/(]/.test(expression[index - 2]))) {
        expression = expression.substring(0, index - 1) + lastToken;
        displayExpr = displayExpr.substring(0, displayExpr.lastIndexOf(formatExpressionForDisplay(lastToken)) - 1) + formatExpressionForDisplay(lastToken);
      } else {
        expression = expression.substring(0, index) + '-' + lastToken;
        displayExpr = displayExpr.substring(0, displayExpr.lastIndexOf(formatExpressionForDisplay(lastToken))) + '−' + formatExpressionForDisplay(lastToken);
      }
    } else {
      // Append standalone minus sign
      expression += '-';
      displayExpr += '−';
    }
    updateDisplay();
  }

  // Recursive Descent Expression Parser
  function evaluateExpression(expr) {
    // Transform formatting symbols
    let s = expr.replace(/pi/g, 'Math.PI')
                .replace(/euler/g, 'Math.E')
                .replace(/Ans/g, localStorage.getItem('calc_ans') || '0');

    const degToRad = (val) => val * Math.PI / 180;
    let pos = 0;

    function peek() {
      return s[pos];
    }

    function next() {
      return s[pos++];
    }

    function parseExpression() {
      let result = parseTerm();
      while (peek() === '+' || peek() === '-') {
        let op = next();
        let right = parseTerm();
        if (op === '+') result += right;
        else result -= right;
      }
      return result;
    }

    function parseTerm() {
      let result = parseFactor();
      while (peek() === '*' || peek() === '/') {
        let op = next();
        let right = parseFactor();
        if (op === '*') result *= right;
        else {
          if (right === 0) throw new Error('DivByZero');
          result /= right;
        }
      }
      return result;
    }

    function parseFactor() {
      if (peek() === '-') {
        next();
        return -parseFactor();
      }
      if (peek() === '+') {
        next();
        return parseFactor();
      }

      let result;

      if (peek() === '(') {
        next(); // consume '('
        result = parseExpression();
        if (peek() === ')') {
          next(); // consume ')'
        }
        if (peek() === '^') {
          next();
          let power = parseFactor();
          result = Math.pow(result, power);
        }
        return result;
      }

      let start = pos;
      if (/[a-zA-Z]/.test(peek()) || (peek() === 'M' && s.substring(pos, pos + 4) === 'Math')) {
        // Functions / Constants parsing
        while (pos < s.length && /[a-zA-Z0-9_.]/.test(peek())) {
          pos++;
        }
        let name = s.substring(start, pos);
        if (name === 'Math.PI') {
          result = Math.PI;
        } else if (name === 'Math.E') {
          result = Math.E;
        } else {
          // Functions sin, cos, tan, log, ln, sqrt
          if (peek() === '(') {
            next(); // consume '('
            let arg = parseExpression();
            if (peek() === ')') {
              next(); // consume ')'
            }
            switch (name) {
              case 'sin':
                result = Math.sin(angleMode === 'DEG' ? degToRad(arg) : arg);
                break;
              case 'cos':
                result = Math.cos(angleMode === 'DEG' ? degToRad(arg) : arg);
                break;
              case 'tan':
                result = Math.tan(angleMode === 'DEG' ? degToRad(arg) : arg);
                break;
              case 'ln':
                if (arg <= 0) throw new Error('InvalidInput');
                result = Math.log(arg);
                break;
              case 'log':
                if (arg <= 0) throw new Error('InvalidInput');
                result = Math.log10(arg);
                break;
              case 'sqrt':
                if (arg < 0) throw new Error('InvalidInput');
                result = Math.sqrt(arg);
                break;
              default:
                throw new Error('UnknownFn');
            }
          } else {
            throw new Error('ParseError');
          }
        }
      } else if (/[0-9.]/.test(peek())) {
        while (pos < s.length && /[0-9.]/.test(peek())) {
          pos++;
        }
        result = parseFloat(s.substring(start, pos));
      } else {
        throw new Error('UnexpectedToken');
      }

      // Handle Percentages (%)
      if (peek() === '%') {
        next();
        result = result / 100;
      }

      // Handle Exponentiation (^)
      if (peek() === '^') {
        next();
        let power = parseFactor();
        result = Math.pow(result, power);
      }

      return result;
    }

    try {
      let val = parseExpression();
      if (pos < s.length) {
        throw new Error('IncompleteExpr');
      }
      if (isNaN(val) || !isFinite(val)) {
        return 'Error';
      }
      // Round float precision errors
      return parseFloat(val.toFixed(12));
    } catch (err) {
      console.warn("Parse error: ", err.message);
      return 'Error';
    }
  }

  // Calculate Action (=)
  function handleCalculate() {
    if (expression === 'Error') return;

    // Balance open parenthesis automatically if needed
    let openParens = (expression.match(/\(/g) || []).length;
    let closeParens = (expression.match(/\)/g) || []).length;
    while (openParens > closeParens) {
      expression += ')';
      displayExpr += ')';
      closeParens++;
    }

    const result = evaluateExpression(expression);
    
    if (result === 'Error') {
      formulaExpr = '';
      displayExpr = 'Error';
      expression = 'Error';
      shouldReset = true;
      updateDisplay();
      return;
    }

    const formattedResult = String(result);
    formulaExpr = displayExpr + ' =';
    displayExpr = formatNumberWithCommas(formattedResult);
    
    // Save to localStorage Ans register
    localStorage.setItem('calc_ans', formattedResult);

    // Save to history
    saveToHistory(formulaExpr, formattedResult);

    expression = formattedResult;
    shouldReset = true;
    updateDisplay();
  }

  function saveToHistory(formulaText, resultText) {
    const record = {
      id: Date.now(),
      formula: formulaText,
      result: resultText
    };

    history.unshift(record);
    if (history.length > 20) {
      history.pop();
    }

    localStorage.setItem('calc_history', JSON.stringify(history));
    renderHistory();
  }

  function renderHistory() {
    if (history.length === 0) {
      historyList.innerHTML = '<div class="empty-history-message">기록이 없습니다.</div>';
      return;
    }

    historyList.innerHTML = history.map(item => `
      <div class="history-item" data-result="${item.result}">
        <div class="history-item-formula">${item.formula}</div>
        <div class="history-item-result">${formatNumberWithCommas(item.result)}</div>
      </div>
    `).join('');

    // Attach click event for history recall
    document.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', () => {
        const val = item.dataset.result;
        expression = val;
        displayExpr = formatNumberWithCommas(val);
        formulaExpr = '';
        shouldReset = true;
        updateDisplay();
        historyPanel.classList.remove('open');
        playClickSound();
      });
    });
  }

  clearHistoryBtn.addEventListener('click', () => {
    history = [];
    localStorage.removeItem('calc_history');
    renderHistory();
    playClickSound();
  });

  // Handle Button Clicks
  calculator.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn');
    if (!btn) return;

    playClickSound();

    // Trigger visual ripple effect
    btn.classList.add('active-keyboard-feedback');
    setTimeout(() => btn.classList.remove('active-keyboard-feedback'), 150);

    // Digit click
    if (btn.classList.contains('btn-number')) {
      inputToken(btn.textContent);
      return;
    }

    // Operator click
    if (btn.classList.contains('btn-operator')) {
      const op = btn.dataset.operator;
      const opMap = {
        add: '+',
        subtract: '-',
        multiply: '*',
        divide: '/'
      };
      const dispMap = {
        add: ' + ',
        subtract: ' − ',
        multiply: ' × ',
        divide: ' ÷ '
      };
      
      // Auto-append operator to Ans if screen is fresh from calculation
      if (shouldReset && expression !== 'Error') {
        shouldReset = false;
      }
      
      inputToken(opMap[op], dispMap[op]);
      return;
    }

    // Scientific Actions
    if (btn.classList.contains('btn-scientific')) {
      const action = btn.dataset.action;
      
      // Pre-add parenthesis for functions
      const fnMap = {
        sin: 'sin(',
        cos: 'cos(',
        tan: 'tan(',
        log: 'log(',
        ln: 'ln(',
        sqrt: 'sqrt('
      };
      
      if (fnMap[action]) {
        inputToken(fnMap[action], action === 'sqrt' ? '√(' : fnMap[action]);
        return;
      }
      
      // Scientific variables & parameters
      switch (action) {
        case 'parenthesis-open':
          inputToken('(', '(');
          break;
        case 'parenthesis-close':
          inputToken(')', ')');
          break;
        case 'pi':
          inputToken('pi', 'π');
          break;
        case 'euler':
          inputToken('euler', 'e');
          break;
        case 'ans':
          inputToken('Ans', 'Ans');
          break;
        case 'square':
          inputToken('^2', '^2');
          break;
        case 'exponent':
          inputToken('^', '^');
          break;
        case 'exp':
          inputToken('*10^', '×10^');
          break;
      }
      return;
    }

    // Functional actions (AC, backspace, etc.)
    const action = btn.dataset.action;
    switch (action) {
      case 'clear':
        clearAll();
        break;
      case 'backspace':
        handleBackspace();
        break;
      case 'percent':
        inputToken('%', '%');
        break;
      case 'toggle-sign':
        toggleSign();
        break;
      case 'decimal':
        inputDecimal();
        break;
      case 'calculate':
        handleCalculate();
        break;
    }
  });

  // Physical Keyboard Support
  document.addEventListener('keydown', (e) => {
    let key = e.key;

    const map = {
      'Enter': 'calculate',
      '=': 'calculate',
      'Backspace': 'backspace',
      'Escape': 'clear',
      'Delete': 'clear',
      'c': 'clear',
      'C': 'clear',
      '%': 'percent',
      '.': 'decimal',
      '+': 'add',
      '-': 'subtract',
      '*': 'multiply',
      '/': 'divide',
      '(': 'parenthesis-open',
      ')': 'parenthesis-close',
      '^': 'exponent'
    };

    // Keyboard Visual Feedback trigger
    function triggerFeedbackAndAct(selector, actionFn) {
      const element = document.querySelector(selector);
      if (element) {
        element.classList.add('active-keyboard-feedback');
        playClickSound();
        if (actionFn) actionFn();
        else element.click();
        setTimeout(() => element.classList.remove('active-keyboard-feedback'), 150);
      }
    }

    if (/\d/.test(key)) {
      const numBtn = Array.from(document.querySelectorAll('.btn-number'))
                          .find(btn => btn.textContent === key);
      if (numBtn) {
        numBtn.classList.add('active-keyboard-feedback');
        playClickSound();
        inputToken(key);
        setTimeout(() => numBtn.classList.remove('active-keyboard-feedback'), 150);
      }
    } else if (map[key]) {
      const mapped = map[key];
      if (['add', 'subtract', 'multiply', 'divide'].includes(mapped)) {
        triggerFeedbackAndAct(`.btn-operator[data-operator="${mapped}"]`);
      } else if (['parenthesis-open', 'parenthesis-close', 'exponent'].includes(mapped)) {
        triggerFeedbackAndAct(`.btn-scientific[data-action="${mapped}"]`);
      } else if (mapped === 'decimal') {
        triggerFeedbackAndAct(`.btn[data-action="decimal"]`, inputDecimal);
      } else if (mapped === 'backspace') {
        triggerFeedbackAndAct(`.btn[data-action="backspace"]`, handleBackspace);
      } else if (mapped === 'clear') {
        triggerFeedbackAndAct(`.btn[data-action="clear"]`, clearAll);
      } else if (mapped === 'calculate') {
        triggerFeedbackAndAct(`.btn-equals`, handleCalculate);
      } else if (mapped === 'percent') {
        triggerFeedbackAndAct(`.btn[data-action="percent"]`, () => inputToken('%', '%'));
      }
      e.preventDefault();
    }
  });
});
