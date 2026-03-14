[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

# layout-lint-mcp

`layout-lint-mcp` is an MCP server that detects real layout bugs using deterministic DOM/CSS math, not AI vision. It uses Playwright to load pages and run structural analyzers for overflow and clipping, responsive regressions, typography/readability problems, spacing rhythm breaks, undersized mobile touch targets, and z-index overlap risk.

## Install

Use as an MCP command (published package):

```bash
npx layout-lint-mcp
```

Local development:

```bash
bun install
bun run check
bun run build
node dist/index.js
```

## MCP Client Config

### opencode.json

```json
{
  "mcpServers": {
    "layout-lint": {
      "command": "npx",
      "args": ["layout-lint-mcp"]
    }
  }
}
```

### Claude Desktop

```json
{
  "mcpServers": {
    "layout-lint": {
      "command": "npx",
      "args": ["layout-lint-mcp"]
    }
  }
}
```

### Cursor

```json
{
  "mcpServers": {
    "layout-lint": {
      "command": "npx",
      "args": ["layout-lint-mcp"]
    }
  }
}
```

## Tools

- `audit_layout`: Full structural scan for overflow, clipping, and viewport overflow.
- `audit_responsive`: Multi-viewport layout regression scan with scrollbar and resize checks.
- `audit_typography`: Font size, line-height, heading order, contrast, and typography consistency audit.
- `audit_spacing`: Margin/padding rhythm and sibling gap consistency audit.
- `audit_touch_targets`: Mobile touch target size audit for interactive controls.
- `highlight_issues`: Injects issue overlays and returns a screenshot (base64 PNG).
- `audit_all`: Runs selected audits and returns deduplicated combined findings.

## Example Output

```json
{
  "tool": "audit_layout",
  "url": "https://example.com",
  "viewport": { "width": 1440, "height": 900 },
  "timestamp": "2026-03-13T23:00:00.000Z",
  "summary": {
    "total": 3,
    "critical": 1,
    "warning": 2,
    "info": 0
  },
  "issues": [
    {
      "severity": "critical",
      "category": "horizontal-overflow",
      "message": "Content width 540px exceeds container width 320px.",
      "element": {
        "selector": "div.card:nth-of-type(1)",
        "tagName": "div",
        "text": "Long title that overflows...",
        "rect": { "x": 24, "y": 180, "width": 320, "height": 84 }
      },
      "suggestion": "Allow wrapping, reduce fixed widths, or adjust overflow rules."
    }
  ]
}
```

## License

MIT. See `LICENSE`.
