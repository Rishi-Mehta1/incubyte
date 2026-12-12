export interface ClosableServer {
  close(callback: () => void): void;
}

/**
 * Builds a single-flight graceful shutdown handler that closes the HTTP server,
 * disconnects the database client, and exits cleanly.
 */
export function createShutdownHandler(
  server: ClosableServer,
  disconnect: () => Promise<void>,
  exit: (code: number) => never = (code) => process.exit(code),
  forceTimeoutMs = 10_000,
): (signal: string) => Promise<void> {
  let shuttingDown = false;

  return (signal: string) => {
    if (shuttingDown) {
      return Promise.resolve();
    }
    shuttingDown = true;

    console.log(`Received ${signal}, shutting down gracefully`);

    return new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        console.error('Forced shutdown after timeout');
        resolve();
        exit(1);
      }, forceTimeoutMs);
      timer.unref();

      server.close(() => {
        void disconnect()
          .catch((err: unknown) => {
            console.error('Error disconnecting database during shutdown:', err);
          })
          .finally(() => {
            clearTimeout(timer);
            resolve();
            exit(0);
          });
      });
    });
  };
}
