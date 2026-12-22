export const REPO = 'hd6066/hcc-study-mentor-pro'
export const APK_NAME = 'HCC-Study.apk'

export interface UpdateInfo {
  versionCode: number
  versionName: string
  apkUrl: string
  notes: string
}

interface GitHubRelease {
  tag_name: string
  body?: string | null
  draft: boolean
  prerelease: boolean
  assets: { name: string; browser_download_url: string }[]
}

/** v1.2.3 -> 10203. Must match the formula used in the build workflow. */
export function versionCodeFromTag(tag: string): number | null {
  const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag)
  if (!m) return null
  return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3])
}

export function toUpdateInfo(release: GitHubRelease): UpdateInfo | null {
  if (release.draft || release.prerelease) return null
  const code = versionCodeFromTag(release.tag_name)
  const asset = release.assets.find((a) => a.name === APK_NAME)
  if (code === null || !asset) return null
  return {
    versionCode: code,
    versionName: release.tag_name.slice(1),
    apkUrl: asset.browser_download_url,
    notes: release.body ?? '',
  }
}

export function isNewer(info: UpdateInfo, currentVersionCode: number): boolean {
  return info.versionCode > currentVersionCode
}

export async function fetchLatestRelease(): Promise<UpdateInfo | null> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (!res.ok) throw new Error(`Could not check for updates (HTTP ${res.status})`)
  return toUpdateInfo((await res.json()) as GitHubRelease)
}
