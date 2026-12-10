const remoteUrl = process.env.FRETARIUM_LIGHTHOUSE_URL;
const localUrl = "http://127.0.0.1:4173/fretarium/";

module.exports = {
  ci: {
    collect: {
      url: [remoteUrl ?? localUrl],
      numberOfRuns: 3,
      ...(remoteUrl
        ? {}
        : {
            startServerCommand: "node scripts/serve-static.mjs",
            startServerReadyPattern: "Serving out at",
          }),
      settings: {
        formFactor: "mobile",
        screenEmulation: {
          mobile: true,
          width: 360,
          height: 740,
          deviceScaleFactor: 2,
          disabled: false,
        },
        throttlingMethod: "simulate",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      },
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 0.9 }],
        "categories:accessibility": ["error", { minScore: 0.9 }],
        "categories:best-practices": ["error", { minScore: 0.9 }],
        "categories:seo": ["error", { minScore: 0.9 }],
        "largest-contentful-paint": ["error", { maxNumericValue: 2500 }],
        "cumulative-layout-shift": ["error", { maxNumericValue: 0.1 }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: ".lighthouse",
    },
  },
};
