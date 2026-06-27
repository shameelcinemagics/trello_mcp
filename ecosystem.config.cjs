// PM2 process configuration for the Trello MCP HTTP server.
//
//   pm2 start ecosystem.config.cjs
//   pm2 logs trello-mcp
//   pm2 restart trello-mcp
//   pm2 save && pm2 startup   # persist across reboots
//
// Credentials are read from the project's .env file (loaded by the server via
// process.loadEnvFile()). Do NOT set TRELLO_*/MCP_AUTH_TOKEN here — empty values
// would override .env and make the server exit on startup.

module.exports = {
  apps: [
    {
      name: 'trello-mcp',
      script: 'dist/http-server.js',
      // Use the project directory as cwd so .env and relative paths resolve.
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 10,
      // Restart if memory grows beyond this.
      max_memory_restart: '256M',
      // Combine stdout/stderr timestamps in pm2 logs.
      time: true,
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
