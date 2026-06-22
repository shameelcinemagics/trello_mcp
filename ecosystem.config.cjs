// PM2 process configuration for the Trello MCP HTTP server.
//
//   pm2 start ecosystem.config.cjs
//   pm2 logs trello-mcp
//   pm2 restart trello-mcp
//   pm2 save && pm2 startup   # persist across reboots
//
// Credentials can be set here, but prefer a non-committed file:
//   pm2 start ecosystem.config.cjs            (uses env below)
// or load from a separate env file you keep out of git.

module.exports = {
  apps: [
    {
      name: 'trello-mcp',
      script: 'dist/http-server.js',
      // Use the project directory as cwd so relative paths resolve.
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
        HOST: '0.0.0.0',
        PORT: '3000',
        // --- Required: fill these in (or set them in your shell/env file) ---
        TRELLO_API_KEY: process.env.TRELLO_API_KEY || '',
        TRELLO_TOKEN: process.env.TRELLO_TOKEN || '',
        // --- Recommended: protect the public endpoint with a bearer token ---
        MCP_AUTH_TOKEN: process.env.MCP_AUTH_TOKEN || '',
      },
    },
  ],
};
