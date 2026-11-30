/** Scene stack (TECHNICAL_PLAN §2). The top scene receives input; World stays mounted under menus and dialogue. */
export type SceneName = "world" | "battle" | "menu" | "dialogue" | "cutscene" | "starter";

export function pushScene(stack: readonly SceneName[], s: SceneName): SceneName[] {
  return [...stack, s];
}
export function popScene(stack: readonly SceneName[]): SceneName[] {
  return stack.length > 1 ? stack.slice(0, -1) : [...stack];
}
export const topScene = (stack: readonly SceneName[]): SceneName => stack[stack.length - 1] ?? "world";
