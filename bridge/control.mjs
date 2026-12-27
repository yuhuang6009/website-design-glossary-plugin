import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { BridgeError, HOST } from './protocol.mjs';

export const CONTROL_VERSION = 1;
export const CONTROL_PATH = '/control';
export const CONTROL_MAX_BYTES = 256 * 1024;

export function controlFile(stateDir, port) {
  return join(stateDir, `bridge-control-${port}.json`);
}

export async function readControl(stateDir, port) {
  try {
    const value = JSON.parse(await readFile(controlFile(stateDir, port), 'utf8'));
    if (value?.version === CONTROL_VERSION && value.port === port &&
        Number.isInteger(value.controlPort) && value.controlPort > 0 && value.controlPort <= 65535 &&
        typeof value.token === 'string' && /^[A-Za-z0-9_-]{32}$/.test(value.token)) return value;
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }
  return null;
}

export async function callControl(record, action, args, signal, timeoutMs = 35_000) {
  const deadline = AbortSignal.timeout(timeoutMs);
  const abortSignal = signal ? AbortSignal.any([signal, deadline]) : deadline;
  const response = await fetch(`http://${HOST}:${record.controlPort}${CONTROL_PATH}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${record.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ action, args }),
    redirect: 'error',
    signal: abortSignal,
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('The local control endpoint did not accept this daemon connection');
  }
  const reply = await response.json();
  if (reply.ok === false) throw new BridgeError(reply.code, reply.message);
  if (reply.ok !== true) throw new Error('Invalid bridge daemon response');
  return reply.value;
}

export async function findDaemon({ stateDir, port, extensionId }) {
  const record = await readControl(stateDir, port);
  if (!record) return null;
  let status;
  try {
    status = await callControl(record, 'status', undefined, undefined, 500);
  } catch {
    return null;
  }
  if (status.version !== CONTROL_VERSION || status.port !== port || status.pid !== record.pid) return null;
  if (extensionId && status.extensionId !== extensionId) {
    throw new BridgeError('DAEMON_CONFIG_MISMATCH', 'The bridge daemon uses a different extension ID. Stop it before changing settings.');
  }
  return { record, status };
}

function quoteWindowsArg(value) {
  return `"${value.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`;
}

function launchDaemon(args, onError) {
  if (process.platform !== 'win32') {
    const child = spawn(process.execPath, args, { detached: true, stdio: 'ignore' });
    child.once('error', onError);
    child.unref();
    return;
  }

  // The Windows process provider starts Node outside the Desktop process tree.
  // Keep PowerShell attached: a detached PowerShell can exit without running the command.
  const commandLine = [process.execPath, ...args].map(quoteWindowsArg).join(' ');
  const launch = '$ErrorActionPreference = "Stop"; ' +
    '$startup = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }; ' +
    '$result = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $env:DTL_DAEMON_COMMAND_LINE; ProcessStartupInformation = $startup }; ' +
    'exit [int]$result.ReturnValue';
  const powershell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const broker = spawn(powershell, ['-NoProfile', '-NonInteractive', '-Command', launch], {
    stdio: 'ignore', windowsHide: true, env: { ...process.env, DTL_DAEMON_COMMAND_LINE: commandLine },
  });
  broker.once('error', onError);
  broker.once('exit', code => {
    if (code === 0) return;
    onError(new BridgeError('DAEMON_LAUNCH_FAILED', `The Windows bridge launcher exited with status ${code ?? 'unknown'}.`));
  });
}

export async function attachOrStart(options) {
  const existing = await findDaemon(options);
  if (existing) return existing;
  const { port, stateDir, extensionId } = options;
  let spawnError;
  launchDaemon([fileURLToPath(new URL('./daemon.mjs', import.meta.url)), String(port), stateDir, extensionId], error => { spawnError = error; });
  const expiresAt = Date.now() + 12_000;
  while (Date.now() < expiresAt) {
    if (spawnError) throw spawnError;
    const running = await findDaemon(options);
    if (running) return running;
    await delay(75);
  }
  throw new BridgeError('DAEMON_UNAVAILABLE', `Could not attach to a compatible bridge daemon on ${HOST}:${port}. Check whether the port is occupied or the state directory is writable.`);
}
