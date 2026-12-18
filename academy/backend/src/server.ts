import { createApp } from './app';
import { env } from './config/env';
import { startVideoCleanupScheduler } from './services/video-cleanup.service';

const app = createApp();
startVideoCleanupScheduler();

app.listen(env.PORT, () => {
  console.log(
    `[ExtremeSolutions Academy API] Listening on port ${env.PORT} (${env.NODE_ENV})`
  );
});
