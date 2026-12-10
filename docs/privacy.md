# Privacy statement

Fretarium is designed so that practice data stays in the current browser.

## Data created by the app

Fretarium stores global settings, saved progressions, and trainer statistics in
one validated versioned envelope at `localStorage["fretarium:state"]`. The data
is not sent to a Fretarium service and is not synchronized between devices.

Import validates JSON atomically before replacing current data. Export creates
a local JSON download. Browser-storage denial, quota failure, or corrupt data
produces a visible warning and preserves a usable session where possible.

## Requests and tracking

Production pages make no application-data API request and include no analytics,
advertising, telemetry, fingerprinting, tracking pixel, or cookie. Runtime
resources are same-origin static assets. Fonts and illustrations are local
system or original assets.

GitHub Pages and the user's browser or network provider may retain ordinary
platform logs under their own policies. Fretarium does not add progression
names, custom tunings, or trainer records to requests, errors, or logs.

## Offline storage

After the first successful online load and service-worker installation,
Fretarium caches the v1 static routes and required same-origin assets for
offline use. The cache never proxies a third-party request and can be removed
through the browser's site-data controls.

## Your controls

Use Settings to export or reset saved data. Clearing this site's browser data
removes local settings, progressions, trainer statistics, and cached
application files from that browser profile.
