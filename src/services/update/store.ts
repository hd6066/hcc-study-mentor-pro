import { create } from 'zustand'
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { ApkUpdater } from './apkUpdater'
import { fetchLatestRelease, isNewer } from './updateCheck'
import type { UpdateInfo } from './updateCheck'

type Status = 'idle' | 'checking' | 'uptodate' | 'available' | 'permission' | 'downloading' | 'error'

interface UpdateState {
  status: Status
  info: UpdateInfo | null
  currentVersion: string
  percent: number
  message: string
  check: (silent?: boolean) => Promise<void>
  install: () => Promise<void>
}

export const useUpdate = create<UpdateState>((set, get) => ({
  status: 'idle',
  info: null,
  currentVersion: '',
  percent: 0,
  message: '',

  check: async (silent = false) => {
    if (!Capacitor.isNativePlatform()) return
    if (get().status === 'checking' || get().status === 'downloading') return
    set({ status: 'checking', message: '' })
    try {
      const app = await App.getInfo()
      const latest = await fetchLatestRelease()
      const newer = latest !== null && isNewer(latest, Number(app.build))
      set({
        currentVersion: app.version,
        info: newer ? latest : null,
        status: newer ? 'available' : 'uptodate',
      })
    } catch (e) {
      set(silent ? { status: 'idle' } : { status: 'error', message: (e as Error).message })
    }
  },

  install: async () => {
    const { info } = get()
    if (!info) return
    try {
      const { allowed } = await ApkUpdater.canInstall()
      if (!allowed) {
        set({ status: 'permission' })
        await ApkUpdater.openInstallSettings()
        return
      }
      set({ status: 'downloading', percent: 0, message: '' })
      const handle = await ApkUpdater.addListener('progress', (e) => set({ percent: e.percent }))
      try {
        await ApkUpdater.downloadAndInstall({ url: info.apkUrl })
        set({ status: 'available' })
      } finally {
        await handle.remove()
      }
    } catch (e) {
      set({ status: 'error', message: (e as Error).message })
    }
  },
}))
