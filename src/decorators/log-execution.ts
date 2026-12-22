export function LogExecution(
  target: object,
  propertyKey: string | symbol,
  descriptor: PropertyDescriptor,
): PropertyDescriptor {
  const original = descriptor.value as unknown;

  if (typeof original !== "function") {
    throw new TypeError(`@LogExecution can only decorate methods: ${String(propertyKey)}`);
  }

  const method = original as (...args: unknown[]) => unknown;
  const methodName = `${target.constructor.name}.${String(propertyKey)}`;

  descriptor.value = function logged(this: unknown, ...args: unknown[]): unknown {
    const startedAt = performance.now();
    const report = (): void => {
      const elapsedMs = Math.round(performance.now() - startedAt);
      console.info(`[LogExecution] ${methodName} took ${elapsedMs}ms`);
    };

    let result: unknown;

    try {
      result = method.apply(this, args);
    } catch (error: unknown) {
      report();
      throw error;
    }

    if (result instanceof Promise) {
      return result.finally(report);
    }

    report();
    return result;
  };

  return descriptor;
}
