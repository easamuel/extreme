module.exports = {
  apps: [
    {
      name: 'es-academy-api',
      cwd: '/var/www/academy.extremesolutions.com.ng/academy/backend',
      script: 'dist/server.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '384M',
      env: {
        NODE_ENV: 'production',
        PORT: 4100,
      },
      error_file: '/var/log/pm2/es-academy-error.log',
      out_file: '/var/log/pm2/es-academy-out.log',
      merge_logs: true,
      time: true,
    },
  ],
};
