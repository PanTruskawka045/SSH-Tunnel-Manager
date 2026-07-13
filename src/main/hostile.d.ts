declare module 'hostile' {
  export function get(preserveFormatting: boolean, callback: (error: Error | null, lines: [string, string][]) => void): void;
  export function set(ip: string, host: string, callback: (error: Error | null) => void): void;
  export function remove(ip: string, host: string, callback: (error: Error | null) => void): void;
}

