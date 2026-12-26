import { withSentryConfig } from "@sentry/nextjs/config";
import { PHASE_PRODUCTION_BUILD } from "next/constants.js";

function config(phase) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (phase === PHASE_PRODUCTION_BUILD && (process.env.VERCEL || url || key)) {
    if (
      !url ||
      !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) ||
      !key ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
    ) {
      throw new Error(
        "Hosted builds require a Supabase project URL and sb_publishable_ key. Demo deployment disabled.",
      );
    }
  }
  return {
    poweredByHeader: false,
    async headers() {
      return [
        {
          source: "/:path*",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            {
              key: "Referrer-Policy",
              value: "strict-origin-when-cross-origin",
            },
          ],
        },
        ...["/", "/admin/:path*", "/console/:path*", "/support/:path*"].map(
          (source) => ({
            source,
            headers: [
              {
                key: "Content-Security-Policy",
                value:
                  "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
              },
              { key: "Referrer-Policy", value: "no-referrer" },
              { key: "X-Frame-Options", value: "DENY" },
              {
                key: "Permissions-Policy",
                value:
                  "camera=(), microphone=(), geolocation=(), display-capture=()",
              },
              { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
            ],
          }),
        ),
        ...["/gobase.js", "/integrations/bea-luxe.js"].map((source) => ({
          source,
          headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
        })),
      ];
    },
  };
}

export default withSentryConfig(config, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  sourcemaps: {
    upload: false,
    delete: false,
  },
  release: { create: false, finalize: false },
  telemetry: false,
});
