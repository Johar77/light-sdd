import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { delimiter, isAbsolute, join, resolve } from 'node:path';

const windows = process.platform === 'win32';
export const binDir = prefix => windows ? prefix : join(prefix, 'bin');

export function commandsOnPath(name) {
  const commands = [];
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    if (!isAbsolute(dir)) continue;
    for (const ext of windows ? ['.ps1', '.cmd', '.exe', '.bat'] : ['']) {
      const file = join(dir, name + ext);
      if (existsSync(file)) commands.push(file);
    }
  }
  return [...new Set(commands)];
}

// Pass paths as data, keeping quotes and PowerShell metacharacters literal.
function userPath(operation, directory = '') {
  const script = `
    $ErrorActionPreference = 'Stop'
    [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
    $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', ($env:LIGHT_SDD_PATH_ACTION -ne 'query'))
    try {
      $raw = $key.GetValue('Path', '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
      $parts = $raw -split ';'
      $dir = $env:LIGHT_SDD_PATH_ENTRY
      switch ($env:LIGHT_SDD_PATH_ACTION) {
        'query' { [Console]::Write($raw) }
        'add' {
          if ($parts -notcontains $dir) {
            $next = if ($raw) { $raw.TrimEnd(';') + ';' + $dir } else { $dir }
            $kind = if ($raw) { $key.GetValueKind('Path') } else { [Microsoft.Win32.RegistryValueKind]::ExpandString }
            $key.SetValue('Path', $next, $kind)
            [Console]::Write('added')
          }
        }
        'remove' {
          if ($parts -contains $dir) {
            $next = ($parts | Where-Object { $_ -ne $dir }) -join ';'
            $key.SetValue('Path', $next, $key.GetValueKind('Path'))
          }
        }
      }
    } finally { $key.Close() }
  `;
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8', windowsHide: true,
    env: { ...process.env, LIGHT_SDD_PATH_ACTION: operation, LIGHT_SDD_PATH_ENTRY: directory }
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(result.stderr || '无法访问用户 PATH');
  return result.stdout;
}

export function persistentPath() {
  if (!windows) return undefined;
  return userPath('query').split(';').filter(Boolean);
}

export function addPath(prefix) {
  if (!windows || prefix.includes(';')) throw Error('--add-path 仅支持不含分号的 Windows 路径');
  return userPath('add', prefix) === 'added';
}

export function removePath(prefix) {
  if (!windows || resolve(prefix) !== prefix) return;
  if (readdirSync(prefix).some(name => name !== 'node_modules') ||
      readdirSync(join(prefix, 'node_modules')).some(name => !name.startsWith('.'))) {
    console.log('目录仍有其他内容，保留 PATH：' + prefix);
    return;
  }
  userPath('remove', prefix);
}
