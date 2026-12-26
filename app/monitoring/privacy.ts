/** Keep error locations and correlation references, excluding user and request payloads. */
export function privateEvent(event: any) {
  const frames = (stack: any) =>
    stack?.frames?.map((f: any) => ({
      filename:
        typeof f.filename === "string"
          ? f.filename.split(/[?#]/)[0]
          : undefined,
      abs_path:
        typeof f.abs_path === "string"
          ? f.abs_path.split(/[?#]/)[0]
          : undefined,
      debug_id:
        typeof f.debug_id === "string" && /^[a-f0-9-]{36}$/i.test(f.debug_id)
          ? f.debug_id
          : undefined,
      function: typeof f.function === "string" ? f.function : undefined,
      lineno: f.lineno,
      colno: f.colno,
      in_app: f.in_app,
    }));
  const tags = Object.fromEntries(
    ["route", "request_id", "status"]
      .filter((k) => typeof event.tags?.[k] === "string")
      .map((k) => [k, event.tags[k]]),
  );
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: event.platform,
    environment: event.environment,
    release: event.release,
    level: event.level,
    message: event.message ? "GoBase application failure" : undefined,
    exception: event.exception
      ? {
          values: event.exception.values?.map((e: any) => ({
            type:
              typeof e.type === "string" && /^[A-Za-z0-9_.]{1,80}$/.test(e.type)
                ? e.type
                : "Error",
            value: "Application error",
            stacktrace: e.stacktrace
              ? { frames: frames(e.stacktrace) }
              : undefined,
            mechanism: e.mechanism
              ? { type: e.mechanism.type, handled: e.mechanism.handled }
              : undefined,
          })),
        }
      : undefined,
    debug_meta: event.debug_meta
      ? {
          images: event.debug_meta.images
            ?.filter(
              (image: any) =>
                image.type === "sourcemap" &&
                typeof image.code_file === "string" &&
                typeof image.debug_id === "string" &&
                /^[a-f0-9-]{36}$/i.test(image.debug_id),
            )
            .map((image: any) => ({
              type: "sourcemap",
              code_file: image.code_file.split(/[?#]/)[0],
              debug_id: image.debug_id,
            })),
        }
      : undefined,
    tags,
  };
}
