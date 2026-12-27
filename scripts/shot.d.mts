/** Types for shot.mjs, for the tests that drive the page. */
export interface Page {
  /** Errors and warnings from the console so far. */
  logs: string[];
  send(method: string, params?: object): Promise<unknown>;
  evaluate(expression: string): Promise<unknown>;
  ready(ms?: number): Promise<boolean>;
  shot(file: string): Promise<void>;
  close(): Promise<unknown>;
}
export function openBrowser(options?: { width?: number; height?: number; flags?: string[] }): Promise<{
  page(url: string, size?: { width: number; height: number }): Promise<Page>;
  close(): Promise<void>;
}>;
