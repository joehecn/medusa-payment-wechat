const { defineConfig } = require("@medusajs/framework/utils");

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL || "sqlite::memory:",
    http: {
      storeCors: process.env.STORE_CORS || "http://localhost:8000",
      adminCors: process.env.ADMIN_CORS || "http://localhost:7000,http://localhost:7001",
      authCors: process.env.AUTH_CORS || "http://localhost:8000",
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    },
  },
  modules: {
    payment: {
      resolve: "@medusajs/payment",
      options: {
        providers: [
          {
            resolve: "medusa-payment-wechat",
            id: "wechat",
            options: {
              appid: process.env.WECHAT_APPID || "test_appid",
              mchid: process.env.WECHAT_MCHID || "test_mchid",
              publicKeyPath: process.env.WECHAT_PUBLIC_KEY_PATH || "./test-keys/public.pem",
              privateKeyPath: process.env.WECHAT_PRIVATE_KEY_PATH || "./test-keys/private.pem",
              v3key: process.env.WECHAT_V3_KEY || "test_v3_key",
              domain: process.env.WECHAT_DOMAIN || "http://localhost:9000",
              platform_fee_percentage: process.env.WECHAT_PLATFORM_FEE_PERCENTAGE || 0.3,
            },
          },
        ],
      },
    },
  },
});