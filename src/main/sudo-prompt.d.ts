declare module 'sudo-prompt' {
  interface Options {
    name?: string;
    icns?: string;
    env?: { [key: string]: string };
  }
  export function exec(
    cmd: string,
    options: Options,
    callback: (error: Error | null, stdout?: string | Buffer, stderr?: string | Buffer) => void
  ): void;
}

