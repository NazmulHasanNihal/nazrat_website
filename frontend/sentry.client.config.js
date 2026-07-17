import * as Sentry from "@sentry/astro";

Sentry.init({
  dsn: "https://b576ce80229862de0903ed4baec976f5@o4511684879843328.ingest.de.sentry.io/4511684926832720",
  // Keep the client bundle lean: errors only, minimal performance sampling.
  tracesSampleRate: 0.1,
  dataCollection: {
    // To disable sending user data and HTTP bodies, uncomment the lines below. For more info visit:
    // https://docs.sentry.io/platforms/javascript/guides/astro/configuration/options/#dataCollection
    // userInfo: false,
    // httpBodies: [],
  },
});
