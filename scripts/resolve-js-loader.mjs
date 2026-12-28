export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if (
      error?.code === 'ERR_MODULE_NOT_FOUND' &&
      typeof specifier === 'string' &&
      specifier.startsWith('.') &&
      !specifier.endsWith('.js') &&
      !specifier.endsWith('.json') &&
      !specifier.endsWith('.mjs') &&
      !specifier.endsWith('.cjs')
    ) {
      return nextResolve(`${specifier}.js`, context);
    }
    throw error;
  }
}
