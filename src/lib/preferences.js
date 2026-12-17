import { z } from "zod";
import { dashboardMetrics, pageSizes } from "./constants.js";

/*
 * How one person likes the staff workspace to look. This is display settings
 * only and is the only staff data kept in the browser: never add names,
 * search text, filters or anything else about a customer.
 */
export const PREFERENCES_KEY = "wadotax-staff-preferences";
export const themes = ["light", "dark"];
export const dashboardSections = ["summary", "charts", "queue"];

export const standardLayout = {
  metrics: dashboardMetrics,
  sections: dashboardSections,
  showCharts: true,
  accessFirst: false,
  // Until staff order the sections, phones show the queue before the charts.
  arranged: false,
};
export const defaultPreferences = {
  theme: "light",
  pageSize: pageSizes[0],
  priorityIndicator: true,
  layout: standardLayout,
};

// Every item once, in any order.
const orderOf = (items) =>
  z
    .array(z.enum(items))
    .length(items.length)
    .refine((list) => new Set(list).size === items.length);

// Each damaged or outdated setting falls back alone; the others are kept.
const schema = z.object({
  theme: z.enum(themes).catch(defaultPreferences.theme),
  pageSize: z.literal(pageSizes).catch(defaultPreferences.pageSize),
  priorityIndicator: z.boolean().catch(defaultPreferences.priorityIndicator),
  layout: z
    .object({
      metrics: orderOf(dashboardMetrics),
      sections: orderOf(dashboardSections),
      showCharts: z.boolean(),
      accessFirst: z.boolean(),
      arranged: z.boolean(),
    })
    .catch(standardLayout),
});

export function parsePreferences(text) {
  try {
    return schema.parse(JSON.parse(text) ?? {});
  } catch {
    return defaultPreferences;
  }
}

// Moves one item of a list to another position.
export function moveItem(list, from, to) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
