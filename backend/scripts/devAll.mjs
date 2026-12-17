import { spawn } from 'node:child_process';

function launchService(name, args) {
  const child = spawn('npm', args, {
    stdio: 'inherit',
    env: process.env
  });

  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

const apiProc = launchService('api', ['run', 'dev']);
const webProc = launchService('web', ['--prefix', 'web', 'run', 'dev']);

function shutdown(signal) {
  apiProc.kill(signal);
  webProc.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
