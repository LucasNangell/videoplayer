const path = require("path");

const deployRoot = __dirname;
const logsDir = path.join(deployRoot, "logs");

module.exports = {
  apps: [
    {
      name: "lan-video-api",
      cwd: deployRoot,
      script: path.join(deployRoot, "apps", "api", "dist", "index.js"),
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000,
      error_file: path.join(logsDir, "api-error.log"),
      out_file: path.join(logsDir, "api-out.log"),
      env: {
        NODE_ENV: "production",
        HOST: "0.0.0.0",
        PORT: 4000,
        DB_PATH: path.join(deployRoot, "apps", "api", "data", "app.db"),
        REINDEX_ON_START: "true"
      }
    },
    {
      name: "lan-video-web",
      cwd: path.join(deployRoot, "apps", "web", "apps", "web"),
      script: "server.js",
      autorestart: true,
      max_restarts: 10,
      restart_delay: 5000,
      error_file: path.join(logsDir, "web-error.log"),
      out_file: path.join(logsDir, "web-out.log"),
      env: {
        NODE_ENV: "production",
        HOSTNAME: "0.0.0.0",
        PORT: 3000
      }
    }
  ]
};
