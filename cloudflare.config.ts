import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "a4d072cffa20ce27d6bfa7ec331f6524",
  worker: defineWorker({
    name: "rsf-brokers",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-03",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    // Custom Domains do Worker — equivalente a routes com zone_name "rsfbrokers.pt"
    // e custom_domain: true no wrangler.toml/painel (strings = só tráfego de produção).
    domains: ["rsfbrokers.pt", "www.rsfbrokers.pt"],
    env: {
      ASSETS: bindings.assets(),
      SITE_URL: bindings.text("https://rsfbrokers.pt"),
    },
  }),
});
