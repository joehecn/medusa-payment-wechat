# E2E 测试环境设置说明

本文档说明了如何设置完整的 Medusa E2E 测试环境。

## 目录结构

```
e2e-test-env/
├── medusa-e2e-test/
│   ├── package.json
│   ├── medusa-config.js
│   ├── .env
│   ├── test-keys/
│   │   ├── public.pem
│   │   └── private.pem
│   └── node_modules/
└── setup-script.js
```

## 设置步骤

### 1. 创建 Medusa 项目

```bash
npx @medusajs/cli@latest new medusa-e2e-test --no-git --no-install
cd medusa-e2e-test
```

### 2. 安装依赖

```bash
npm install
```

### 3. 安装微信支付插件

```bash
npm install ../path/to/medusa-payment-wechat
```

### 4. 配置环境变量

创建 `.env` 文件：

```env
NODE_ENV=development
PORT=9000
DATABASE_URL=sqlite::memory:
JWT_SECRET=supersecret
COOKIE_SECRET=supersecret
STORE_CORS=http://localhost:8000
ADMIN_CORS=http://localhost:7000,http://localhost:7001
AUTH_CORS=http://localhost:8000

# WeChat Pay Configuration
WECHAT_APPID=test_appid
WECHAT_MCHID=test_mchid
WECHAT_PUBLIC_KEY_PATH=./test-keys/public.pem
WECHAT_PRIVATE_KEY_PATH=./test-keys/private.pem
WECHAT_V3_KEY=test_v3_key
WECHAT_DOMAIN=http://localhost:9000
WECHAT_PLATFORM_FEE_PERCENTAGE=0.3
```

### 5. 配置插件

更新 `medusa-config.js`：

```javascript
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
```

### 6. 创建测试密钥

创建 `test-keys` 目录并添加测试用的公钥和私钥文件。

### 7. 构建和运行

```bash
npm run build
npm run migrate
npm run start
```

### 8. 运行 E2E 测试

在插件目录中运行：

```bash
npm run test:e2e
```

## 自动化设置脚本

使用 `npm run test:e2e:setup` 命令可以自动完成上述所有步骤。