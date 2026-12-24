# Calculator

A responsive, dark-themed calculator with persistent history, built with plain HTML, CSS and JavaScript.

## Features
- Addition, subtraction, multiplication and division with operator precedence
- Percentages, decimals and negative numbers
- Live preview and thousand separators
- Mouse, touch and keyboard input
- Last 50 calculations saved in LocalStorage; reuse an expression or a result
- Clear error messages; no `eval()` or `Function()`

`%` always means "divide by 100": `200 × 10% = 20`, and `200 + 10% = 200.1`.
Results are rounded to 15 significant digits (standard floating-point arithmetic).

## Technologies
HTML5, CSS3, JavaScript (ES6+), LocalStorage. No dependencies.

## Screenshots
_Add `assets/desktop.png` and `assets/mobile.png`, then link them here._

## Structure
```
calculator-app/
├── index.html      # Page structure and buttons
├── css/style.css   # Theme and responsive layout
├── js/script.js    # Input, parser, display, history
├── assets/         # Optional local files
└── README.md
```

## How to run
1. Download or clone the project.
2. Open the `calculator-app` folder.
3. Double-click `index.html`. No install or server is needed.

## Keyboard shortcuts
| Key | Action |
|---|---|
| `0`–`9`, `.` | Enter a number |
| `+` `-` `*` `/` | Operators |
| `%` | Percent |
| `Enter` or `=` | Calculate |
| `Backspace` | Delete last character |
| `Escape` | Clear |

## Future improvements
Parentheses, a light theme, and history export.

## License
MIT License. Add a `LICENSE` file with the MIT text, your name and the year before publishing.
