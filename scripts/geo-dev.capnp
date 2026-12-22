using Workerd = import "/workerd/workerd.capnp";
# Preview the Pages Function with the same public-network boundary as production.
const config :Workerd.Config = (
  services = [
    (name = "preview", worker = (
      modules = [
        (name = "scripts/geo-preview.mjs", esModule = embed "geo-preview.mjs"),
        (name = "functions/api/geo.js", esModule = embed "../functions/api/geo.js"),
        (name = "functions/lib/geo.mjs", esModule = embed "../functions/lib/geo.mjs")
      ],
      compatibilityDate = "2025-04-01",
      bindings = [
        (name = "ASSETS", service = "assets"),
        (name = "PUBLIC_WEB", service = "web")
      ]
    )),
    (name = "assets", disk = (path = "public", writable = false)),
    (name = "web", network = (allow = ["public"], tlsOptions = (trustBrowserCas = true)))
  ],
  sockets = [(name = "http", address = "127.0.0.1:8793", http = (), service = "preview")]
);
