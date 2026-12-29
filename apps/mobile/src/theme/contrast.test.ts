import { createFinanceTheme, type FinanceTheme } from "./index";

// WCAG 2.1 AA: 4.5:1 for body text, 3:1 for icons and progress bars.
const TEXT_RATIO = 4.5;
const GRAPHIC_RATIO = 3;

function luminance(color: string) {
  const channels = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/)?.slice(1).map(Number);
  if (!channels) {
    throw new Error(`Expected an opaque rgb() color, got ${color}`);
  }
  const [r, g, b] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

// Only pairs the app really draws.
const textPairs = ({ colors, finance }: FinanceTheme): Record<string, [string, string]> => ({
  "body on background": [colors.onBackground, colors.background],
  "muted on surface": [colors.onSurfaceVariant, colors.surface],
  "muted on secondary container": [colors.onSurfaceVariant, colors.secondaryContainer],
  "muted on tertiary container": [colors.onSurfaceVariant, colors.tertiaryContainer],
  "body on dialog": [colors.onSurface, colors.elevation.level3],
  "muted on dialog": [colors.onSurfaceVariant, colors.elevation.level3],
  "body on surface variant": [colors.onSurface, colors.surfaceVariant],
  "action on background": [colors.primary, colors.background],
  "action on dialog": [colors.primary, colors.elevation.level3],
  "button label": [colors.onPrimary, colors.primary],
  "tonal button label": [colors.onSecondaryContainer, colors.secondaryContainer],
  "hero text": [colors.onTertiaryContainer, colors.tertiaryContainer],
  "error on dialog": [colors.error, colors.elevation.level3],
  "error on surface": [colors.error, colors.surface],
  "error card title": [colors.onErrorContainer, colors.errorContainer],
  "error card detail": [colors.onErrorContainer, colors.errorContainer],
  "dashboard hero": [colors.onPrimaryContainer, colors.primaryContainer],
  "muted on forecast card": [colors.onSurfaceVariant, colors.surfaceVariant],
  "income on forecast card": [finance.income, colors.surfaceVariant],
  "expense on forecast card": [finance.expense, colors.surfaceVariant],
  "forecast up chip": [colors.onSecondaryContainer, finance.incomeContainer],
  "forecast down chip": [colors.onSecondaryContainer, finance.expenseContainer],
  "income on surface": [finance.income, colors.surface],
  "expense on surface": [finance.expense, colors.surface],
  "warning on surface": [finance.warning, colors.surface],
  "income card": [finance.onIncome, finance.income]
});

const graphicPairs = ({ colors }: FinanceTheme): Record<string, [string, string]> => ({
  "progress on surface": [colors.primary, colors.surface],
  "debt progress on surface": [colors.secondary, colors.surface],
  "field outline on dialog": [colors.outline, colors.elevation.level3]
});

describe.each(["brown", "blue", "pink"] as const)("%s theme contrast", (colorTheme) => {
  it.each(["light", "dark"] as const)("meets WCAG AA in %s mode", (mode) => {
    const theme = createFinanceTheme(colorTheme, mode);
    const failures = [
      ...Object.entries(textPairs(theme)).map((pair) => [...pair, TEXT_RATIO] as const),
      ...Object.entries(graphicPairs(theme)).map((pair) => [...pair, GRAPHIC_RATIO] as const)
    ]
      .map(([name, [foreground, background], minimum]) => ({
        name,
        minimum,
        ratio: contrast(foreground, background)
      }))
      .filter(({ minimum, ratio }) => ratio < minimum)
      .map(({ minimum, name, ratio }) => `${name}: ${ratio.toFixed(2)} (needs ${minimum})`);

    expect(failures).toEqual([]);
  });
});
