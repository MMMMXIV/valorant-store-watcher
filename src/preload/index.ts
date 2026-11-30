import { contextBridge, ipcRenderer } from 'electron'

/** Whitelisted, typed bridge. The renderer has no Node access and never receives secrets. */
const invoke = (channel: string, arg?: unknown) => ipcRenderer.invoke(channel, arg)

const api = {
  getState: () => invoke('app:getState'),
  catalog: {
    list: () => invoke('catalog:list'),
    update: (force: boolean) => invoke('catalog:update', { force })
  },
  wishlist: {
    list: () => invoke('wishlist:list'),
    add: (skinId: string, priority?: string) => invoke('wishlist:add', { skinId, priority }),
    remove: (skinId: string) => invoke('wishlist:remove', { skinId }),
    setPriority: (skinId: string, priority: string) => invoke('wishlist:setPriority', { skinId, priority }),
    reorder: (ids: string[]) => invoke('wishlist:reorder', { ids })
  },
  store: {
    checkNow: () => invoke('store:checkNow')
  },
  history: () => invoke('history:get'),
  settings: { update: (patch: Record<string, unknown>) => invoke('settings:update', patch) },
  webhook: {
    set: (url: string) => invoke('webhook:set', { url }),
    clear: () => invoke('webhook:clear'),
    test: (url?: string) => invoke('webhook:test', { url })
  },
  monitor: { setPaused: (paused: boolean) => invoke('monitor:setPaused', { paused }) },
  diagnostics: () => invoke('diagnostics:get'),
  openExternal: (url: string) => invoke('app:openExternal', { url }),
  openLogs: () => invoke('app:openLogs'),
  wipeAll: (confirm: string) => invoke('app:wipeAll', { confirm }),
  bot: {
    set: (userId: string, token?: string) => invoke('bot:set', { token, userId }),
    clear: () => invoke('bot:clear'),
    test: () => invoke('bot:test')
  },
  sensitivity: {
    load: () => invoke('sensitivity:load'),
    save: (data: unknown) => invoke('sensitivity:save', { data })
  },
  crosshair: {
    load: () => invoke('crosshair:load'),
    save: (list: unknown) => invoke('crosshair:save', { list })
  },
  clipboard: {
    writeText: (text: string) => invoke('clipboard:writeText', { text }),
    readText: () => invoke('clipboard:readText')
  },
  tier: {
    load: () => invoke('tier:load'),
    save: (data: unknown) => invoke('tier:save', { data }),
    export: (action: 'save' | 'copy' | 'sharex', spec: unknown) => invoke('tier:export', { action, spec })
  },
  update: {
    check: () => invoke('update:check'),
    download: () => invoke('update:download'),
    install: () => invoke('update:install')
  },
  riot: {
    login: (key?: string, label?: string) => invoke('riot:login', { key, label }),
    loginWithSsid: (ssid: string, key?: string, label?: string) => invoke('riot:loginWithSsid', { key, label, ssid }),
    rename: (key: string, label: string) => invoke('riot:rename', { key, label }),
    setRegion: (key: string, region: string) => invoke('riot:setRegion', { key, region }),
    removeAccount: (key: string) => invoke('riot:removeAccount', { key }),
    logout: () => invoke('riot:logout')
  },
  onStateChanged: (cb: () => void) => {
    const fn = () => cb()
    ipcRenderer.on('state:changed', fn)
    return () => ipcRenderer.removeListener('state:changed', fn)
  }
}

contextBridge.exposeInMainWorld('vsw', api)
export type VswApi = typeof api
