# Pika Calendar controls

The Work roster and Personal checklist share beUI Pro’s `segmented-meter`. The search dialog uses `animated-modal` and its built-in `morphic-tooltip` close control. The host page owns the selected date, search results, shift highlights and checklist filter. No calendar records are passed to a registry or analytics service.

## Normal build

Run `npm ci`, `npm test`, `npm run lint` and `npx tsc --noEmit` with the Node version in `.node-version`. The public repository includes a compiled app module at `app/generated/calendar-ui.js`, its TypeScript declarations and the app-specific wrapper. Cloudflare Pages builds without registry credentials. Styles are in `app/calendar-ui.css`.

## Updating the compiled controls

1. Use an authenticated beUI Pro MCP connection to fetch the web components `segmented-meter` and `animated-modal` with `get_component`. Include their shared files and the tooltip dependency. Keep the complete source tree in the ignored `tools/calendar-ui/.beui/` directory. Map targets beginning with `@components/` and `@lib/` to `components/` and `lib/` in that directory.
2. Include the public `@beui/button-base`, `@beui/button-stateful` and `@beui/digit-swap` registry items and their dependencies from `https://beui.dev/r/<slug>.json`. Keep the same target paths so the build resolves registry imports separately from the app.
3. Edit `controls.jsx` and update `app/generated/calendar-ui.d.ts` for prop changes. Run `npm run build:calendar-ui` to produce the app module. The tests compare the wrapper digest to catch stale builds. Keep credentials, registry sources and source maps out of version control.
4. Test the normal build, then verify month swipes, Work Estimate, search, the Personal checklist, keyboard navigation, small screens and reduced motion with sample events. Bump the app shell cache version in `public/sw.js` when shipping an update.
