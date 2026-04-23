import { spawn } from 'child_process';

const rawArgs = process.argv.slice(2);
const filteredArgs = [];

for (let i = 0; i < rawArgs.length; i++) {
  const arg = rawArgs[i];
  // Handle the --host flag passed by the platform
  if (arg === '--host') continue;
  filteredArgs.push(arg);
}

// Add mandatory container flags
const finalArgs = ['dev', '-p', '3000', '-H', '0.0.0.0', ...filteredArgs];

console.log('Starting Next.js Dev Server:', finalArgs.join(' '));

const child = spawn('npx', ['next', ...finalArgs], {
  stdio: 'inherit',
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }
});

child.on('error', (err) => {
  console.error('Failed to start process:', err);
});
