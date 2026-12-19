// Declarações mínimas do runtime Node para o typecheck (checkJs) sem
// depender de @types/node: só a superfície que src/server.mjs usa.
declare module 'node:http' {
  export function createServer(handler: (req: any, res: any) => void): any;
}
declare module 'node:crypto' {
  export function randomBytes(size: number): any;
  export function scryptSync(password: string, salt: string, keylen: number): any;
  export function timingSafeEqual(a: any, b: any): boolean;
}
declare const process: { env: Record<string, string | undefined>; argv: string[] };
declare const Buffer: any;
