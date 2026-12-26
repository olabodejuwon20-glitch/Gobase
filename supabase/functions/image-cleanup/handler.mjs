const format =
  /^[a-f0-9-]{36}\/[a-f0-9-]{36}\/(catalog|gobase)\/(Production|Development|Staging)\/[a-f0-9-]{36}$/;
export async function clean(request, authorize, api) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  try {
    const token = request.headers.get("authorization");
    if (!token?.startsWith("Bearer ") || !(await authorize(token.slice(7))))
      return new Response(null, { status: 403 });
  } catch {
    return new Response(null, { status: 403 });
  }
  try {
    const candidates = await api(
      "/rest/v1/rpc/expired_image_uploads",
      "POST",
      {},
    );
    if (!Array.isArray(candidates) || candidates.length > 100) throw Error();
    const prefixes = candidates.map(({ name, touched }) => {
      if (!format.test(name) || !(Date.parse(touched) < Date.now() - 86400000))
        throw Error();
      return name;
    });
    if (prefixes.length) {
      const removed = await api("/storage/v1/object/image-inbox", "DELETE", {
        prefixes,
      });
      if (!Array.isArray(removed) || removed.length !== prefixes.length)
        throw Error();
    }
    return Response.json(
      { removed: prefixes.length },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return new Response(null, { status: 502 });
  }
}
