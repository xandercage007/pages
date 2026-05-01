const STRIP_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "forwarded",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-port",
  "cf-ray",
  "cf-connecting-ip",
  "cf-visitor",
  "cf-ipcountry",
]);

export async function onRequest(context) {
  const { request, env } = context;

  // در کلودفلر متغیرهای محیطی از طریق env در دسترس هستند
  const PATH = (env.TRD || "").replace(/\/$/, "");

  if (!PATH) {
    return new Response("err : path not configured", { status: 500 });
  }

  try {
    const url = new URL(request.url);
    // ساخت آدرس مقصد: PATH + مسیر فعلی درخواست
    const targetUrl = PATH + url.pathname + url.search;

    const out = new Headers();
    let clientIp =
      request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-real-ip");

    for (const [k, v] of request.headers) {
      const lowerKey = k.toLowerCase();
      if (STRIP_HEADERS.has(lowerKey)) continue;
      if (lowerKey.startsWith("cf-")) continue; // حذف هدرهای اختصاصی کلودفلر
      out.set(k, v);
    }

    if (clientIp) {
      out.set("x-forwarded-for", clientIp);
      out.set("x-real-ip", clientIp);
    }

    const method = request.method;
    const hasBody = !["GET", "HEAD"].includes(method);

    return await fetch(targetUrl, {
      method,
      headers: out,
      body: hasBody ? request.body : undefined,
      redirect: "manual",
      // در کلودفلر duplex: 'half' برای استریم‌ها نیاز است
      duplex: "half",
    });
  } catch (err) {
    return new Response("relay error: " + err.message, { status: 502 });
  }
}
