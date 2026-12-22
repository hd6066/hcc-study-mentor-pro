import { Link } from 'react-router-dom'
import { useUpdate } from '../../services/update/store'

export function UpdateBanner() {
  const { status, info } = useUpdate()
  if (status !== 'available' || !info) return null
  return (
    <div className="flex items-center justify-between gap-3 bg-primary px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-sm text-primary-fg">
      <span>Version {info.versionName} is available.</span>
      <Link to="/settings" className="rounded-lg bg-primary-fg/15 px-3 py-1.5 font-medium">
        Update
      </Link>
    </div>
  )
}
