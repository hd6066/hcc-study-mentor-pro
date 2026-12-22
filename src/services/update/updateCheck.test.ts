import { describe, it, expect } from 'vitest'
import { isNewer, toUpdateInfo, versionCodeFromTag } from './updateCheck'

const release = (over = {}) => ({
  tag_name: 'v1.2.3',
  draft: false,
  prerelease: false,
  assets: [{ name: 'HCC-Study.apk', browser_download_url: 'https://github.com/x/y.apk' }],
  ...over,
})

describe('update check', () => {
  it('converts tags to version codes', () => {
    expect(versionCodeFromTag('v1.2.3')).toBe(10203)
    expect(versionCodeFromTag('v0.0.1')).toBe(1)
    expect(versionCodeFromTag('build-5')).toBeNull()
  })
  it('only offers published releases that contain the APK', () => {
    expect(toUpdateInfo(release())?.versionName).toBe('1.2.3')
    expect(toUpdateInfo(release({ draft: true }))).toBeNull()
    expect(toUpdateInfo(release({ prerelease: true }))).toBeNull()
    expect(toUpdateInfo(release({ assets: [] }))).toBeNull()
  })
  it('detects newer versions only', () => {
    const info = toUpdateInfo(release())!
    expect(isNewer(info, 10202)).toBe(true)
    expect(isNewer(info, 10203)).toBe(false)
    expect(isNewer(info, 10300)).toBe(false)
  })
})
