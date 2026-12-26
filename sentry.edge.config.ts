import * as Sentry from "@sentry/nextjs";
import { privateEvent } from "./app/monitoring/privacy";
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: !!process.env.SENTRY_DSN,
  environment: process.env.VERCEL_ENV || "development",
  tracesSampleRate: 0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
  },
  _experiments: { agentSetupComplete: true },
  beforeBreadcrumb: () => null,
  beforeSend: privateEvent,
});
