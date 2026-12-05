// Lets an e2e script import the server's TypeScript (api/*.ts) straight into Node, as Vercel's builder reads it: a relative import without
// an extension ("./_lib/paymob") is tried with ".ts" (Node strips the types itself). Register it before importing the server:
//   import { register } from 'node:module';
//   register('./_tsresolve.mjs', import.meta.url);
//   const { handle } = await import('../../../api/goen.ts');
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (e?.code === 'ERR_MODULE_NOT_FOUND' && /^\.\.?\//.test(specifier) && !/\.[cm]?[jt]s$/.test(specifier)) return next(`${specifier}.ts`, context);
    throw e;
  }
}
