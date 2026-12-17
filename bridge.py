"""Install local voice IPC in a private copy of Craft Agents 0.16.4."""
import json
from pathlib import Path

_PRELOAD = r"""
;(() => {
  const { contextBridge, ipcRenderer } = require('electron')
  const page = require('node:path').join(__dirname, 'renderer/index.html')
  if (!process.isMainFrame || location.protocol !== 'file:' ||
      require('node:url').fileURLToPath(location.href) !== page) return
  contextBridge.exposeInMainWorld('craftSpeech', {
    run: async (request, receive) => {
      if (request.op !== 'tts') return ipcRenderer.invoke('localVoice:run', request)
      const id = crypto.randomUUID()
      // The invoke response may arrive before the last audio events.
      let received=0, expected, finish, timeout
      const drained=new Promise(resolve=>{finish=resolve})
      const listener = (_, key, chunk) => {
        if (id !== key) return
        receive(chunk)
        if (++received === expected) finish()
      }
      ipcRenderer.on('localVoice:audio', listener)
      try {
        const result=await ipcRenderer.invoke('localVoice:run', request, id)
        expected=result.count
        if (received < expected) {
          timeout=setTimeout(finish, 5000)
          await drained
        }
        return result
      } finally {
        clearTimeout(timeout)
        ipcRenderer.off('localVoice:audio', listener)
      }
    },
    cancel: () => ipcRenderer.send('localVoice:cancel'),
    pasteContext: async () => {
      if (!navigator.userActivation.isActive) throw new Error('Click Paste context to import the clipboard.')
      return ipcRenderer.invoke('localVoice:pasteContext')
    },
    readLexicon: () => ipcRenderer.invoke('localVoice:readLexicon'),
    saveLexicon: entries => ipcRenderer.invoke('localVoice:saveLexicon', entries),
    microphone: () => ipcRenderer.invoke('localVoice:microphone')
  })
})()
"""

_MAIN = r"""
;(() => {
  const { ipcMain, app, BrowserWindow, systemPreferences } = require('electron')
  const { join } = require('node:path')
  const { fileURLToPath } = require('node:url')
  const { spawn } = require('node:child_process')
  const root = __VOICE_ROOT__
  function trusted({sender, senderFrame}) {
    if (!senderFrame || senderFrame !== sender.mainFrame ||
        BrowserWindow.fromWebContents(sender)?.webContents !== sender) return false
    try {
      return fileURLToPath(senderFrame.url) === join(__dirname, 'renderer/index.html')
    } catch { return false }
  }

  ipcMain.handle('localVoice:pasteContext', event => {
    if (!trusted(event) || !event.sender.isFocused()) throw new Error('Focus the chat to paste context.')
    const {clipboard} = require('electron')
    const text = clipboard.readText()
    if (text.length > 32000) throw new Error('Copy up to 32,000 characters at once.')
    if (text.trim()) return {text}
    const source = clipboard.readImage()
    if (source.isEmpty()) throw new Error('Copy some text or a screenshot first.')
    const {width, height} = source.getSize(1)
    const scale = Math.min(1, 1600 / Math.max(width, height))
    const preview = source.resize({
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      quality: 'better'
    }).toPNG({scaleFactor: 1})
    // Check encoded pixels as well as logical size on Retina displays.
    if (preview.length < 24 || preview.length > 12 * 1024 * 1024 ||
        preview.readUInt32BE(16) > 1600 || preview.readUInt32BE(20) > 1600)
      throw new Error('Copy a smaller screenshot.')
    return {image: 'data:image/png;base64,' + preview.toString('base64')}
  })

  const fs = require('node:fs/promises')
  function dictionaryPath(event) {
    if (!trusted(event)) throw new Error('Invalid dictionary request origin')
    return join(app.getPath('userData'), 'voice-dictionary.json')
  }
  function dictionary(entries) {
    if (!Array.isArray(entries) || entries.length > 500)
      throw new Error('Use up to 500 dictionary entries.')
    return Array.from(entries, entry => {
      const row = {}
      for (const key of ['term', 'heard', 'say']) {
        const value = entry?.[key]
        if (typeof value !== 'string' || value.length > 160 || /[\x00-\x1f]/.test(value))
          throw new Error('Use single-line dictionary fields up to 160 characters.')
        row[key] = value.trim()
      }
      if (!row.term) throw new Error('Enter a term for every dictionary entry.')
      return row
    })
  }
  ipcMain.handle('localVoice:readLexicon', async event => {
    const path = dictionaryPath(event)
    const {O_RDONLY, O_NOFOLLOW, O_NONBLOCK} = require('node:fs').constants
    let file
    try {
      file = await fs.open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK)
      const stat = await file.stat()
      if (!stat.isFile() || stat.size > 2 * 1024 * 1024)
        throw new Error('Invalid dictionary file.')
      return dictionary(JSON.parse(await file.readFile('utf8')))
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    } finally {
      await file?.close()
    }
  })
  ipcMain.handle('localVoice:saveLexicon', async (event, entries) => {
    const path = dictionaryPath(event)
    const rows = dictionary(entries)
    const temp = path + '.' + require('node:crypto').randomUUID()
    const file = await fs.open(temp, 'wx', 0o600)
    try {
      try {
        await file.writeFile(JSON.stringify(rows))
        await file.sync()
      } finally {
        await file.close()
      }
      await fs.rename(temp, path)
      return rows
    } catch (error) {
      await fs.unlink(temp).catch(() => {})
      throw error
    }
  })

  function validate(request) {
    if (request?.op === 'warm') return {op:'warm'}
    if (request?.op === 'tts') {
      const {text, voice} = request
      if (typeof text === 'string' && text.length <= 1200 && text.trim() &&
          ['male', 'vivian', 'anna'].includes(voice)) return {op:'tts', text, voice}
    } else if (request?.op === 'stt') {
      const {audio} = request
      if (typeof audio === 'string' && audio.length <= 8 * 1024 * 1024 &&
          audio.startsWith('UklGR') && /^[A-Za-z0-9+/]+=*$/.test(audio))
        return {op:'stt', audio}
    }
    throw new Error('Invalid or oversized voice input')
  }

  // Recognition must stay responsive even during a cold synthesis load.
  const workers = new Map()
  function idle(state) {
    clearTimeout(state.timer)
    state.timer = setTimeout(() => stop(state, 'Idle'), state.kind==='tts'?300000:60000)
  }
  function stop(state, reason) {
    if (!state || workers.get(state.kind) !== state) return
    workers.delete(state.kind)
    clearTimeout(state.timer)
    state.child.kill('SIGKILL')
    state.pending?.reject(new Error(reason))
  }

  function launch(kind) {
    const child = spawn(join(root, '.venv/bin/python'), ['-u', 'worker.py'], {
      cwd: root,
      env: {
        HOME: process.env.HOME, TMPDIR: process.env.TMPDIR,
        PATH: '/usr/bin:/bin', LANG: 'en_US.UTF-8',
        HF_HUB_OFFLINE: '1', PYTHONNOUSERSITE: '1'
      },
      stdio: ['pipe', 'pipe', 'ignore']
    })
    const state = {kind, child, buffer:''}
    workers.set(kind, state)
    const failed = () => stop(state, 'Local speech worker stopped. Check the installation.')
    child.on('error', failed)
    child.on('close', failed)
    child.stdin.on('error', failed)
    child.stdout.on('error', failed)
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', chunk => {
      if (workers.get(state.kind) !== state) return
      state.buffer += chunk
      if (!state.pending || state.buffer.length > 32 * 1024 * 1024) return failed()
      const lines = state.buffer.split('\n')
      state.buffer = lines.pop()
      for (const line of lines) {
        const pending = state.pending
        if (!pending) return failed()
        let result
        try { result = JSON.parse(line) }
        catch { return failed() }
        if (result.chunk) {
          if (pending.owner.isDestroyed()) return failed()
          pending.owner.send('localVoice:audio', pending.id, result.chunk)
          continue
        }
        idle(state)
        state.pending = null
        if (result?.error) pending.reject(new Error(String(result.error).slice(0, 300)))
        else pending.resolve(result)
      }
    })
    return state
  }

  ipcMain.handle('localVoice:run', async (event, request, id) => {
    if (!trusted(event)) throw new Error('Invalid voice request origin')
    const input = validate(request)
    const kind=input.op==='stt'?'stt':'tts'
    const current=workers.get(kind)
    if (input.op==='warm') {
      if (current) {
        if (!current.pending) idle(current)
        return current.warming || {ready:true}
      }
      // Avoid speculative loading when swap has nearly filled the disk.
      const disk=require('node:fs').statfsSync(root)
      if (disk.bavail*disk.bsize < 2*1024**3) return {ready:false}
    }
    if (current?.pending) throw new Error('Local speech is busy')
    const state = current || launch(kind)
    clearTimeout(state.timer)
    const owner = event.sender
    const cancel = () => stop(state, 'Speech cancelled')
    owner.once('destroyed', cancel)
    owner.once('render-process-gone', cancel)
    const navigate = (_e, _url, inPlace, main) => { if (main && !inPlace) cancel() }
    owner.on('did-start-navigation', navigate)
    try {
      const task = new Promise((resolve, reject) => {
        state.pending = {owner, resolve, reject, id, op:input.op}
        state.timer = setTimeout(() => stop(state, 'Speech timed out'), 180000)
        state.child.stdin.write(JSON.stringify(input) + '\n')
      })
      if (input.op==='warm') state.warming=task
      return await task
    } finally {
      if (input.op==='warm') state.warming=null
      owner.off('destroyed', cancel)
      owner.off('render-process-gone', cancel)
      owner.off('did-start-navigation', navigate)
    }
  })
  ipcMain.on('localVoice:cancel', event => {
    if (!trusted(event)) return
    for (const state of workers.values())
      if (state.pending?.owner===event.sender && state.pending.op!=='warm')
        stop(state, 'Speech cancelled')
  })
  ipcMain.handle('localVoice:microphone', event => {
    if (!trusted(event) || !event.sender.isFocused()) return false
    return systemPreferences.askForMediaAccess('microphone')
  })
  app.once('before-quit', () => {for (const state of workers.values()) stop(state,'Craft is closing')})
})()
"""


def patch(app: Path, root: Path):
    app = Path(app).resolve()
    root = Path(root).resolve()
    if app.is_relative_to('/Applications/Craft Agents.app'):
        raise ValueError('Use a copy of Craft Agents')
    if json.loads((app / 'package.json').read_text())['version'] != '0.16.4':
        raise ValueError('Recheck the Electron entrypoints on this version')
    dist = app / 'dist'
    targets = {
        dist / 'main.cjs': _MAIN.replace('__VOICE_ROOT__', json.dumps(str(root))),
        dist / 'bootstrap-preload.cjs': _PRELOAD,
    }
    for path in targets:
        if path.is_symlink() or path.stat().st_nlink != 1 or b'localVoice:run' in path.read_bytes():
            raise ValueError(f'Expected an independent unpatched file: {path}')
    for path, addition in targets.items():
        with path.open('a') as stream:
            stream.write(addition)
