const { defineConfig } = require("@medusajs/framework/utils");

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL || "sqlite::memory:",
    databaseDriverOptions: {
      connection: {
        ssl: false,
      },
    },
  },
  modules: {
    // We'll define our module in the test runner
  },
});