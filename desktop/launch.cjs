const path = require('node:path');
const { spawn } = require('node:child_process');

async function launch() {
  const root = path.resolve(__dirname, '..');
  const { createServer } = await import('vite');
  const electronPath = require('electron');
  // A dedicated loopback address prevents collisions with the usual Vite port
  // and gives the desktop browser its own stable storage origin.
  const server = await createServer({
    root,
    server: { host: '127.0.0.1', port: 4177, strictPort: true },
  });
  let child;
  let stopping = false;
  async function stop(code = 0) {
    if (stopping) return;
    stopping = true;
    if (child && child.exitCode === null) child.kill();
    await server.close();
    process.exitCode = code;
  }
  try {
    await server.listen();
    console.log('Starting PINK HOUR desktop mode at http://127.0.0.1:4177');
    child = spawn(electronPath, [path.join(__dirname, 'main.cjs')], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env },
    });
    child.on('exit', code => { void stop(code ?? 0); });
    child.on('error', error => { console.error(error); void stop(1); });
    process.on('SIGINT', () => { void stop(0); });
    process.on('SIGTERM', () => { void stop(0); });
  } catch (error) {
    console.error(error);
    await stop(1);
  }
}
launch().catch(error => { console.error(error); process.exitCode=1; });
