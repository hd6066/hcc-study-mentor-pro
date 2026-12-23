import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '../components/common/EmptyState'
import { useT } from '../i18n/store'

export default function NotFound() {
  const t = useT()
  return (
    <EmptyState
      icon={Compass}
      title={t('nf.title')}
      description={t('nf.desc')}
      action={<Link to="/" className="text-sm font-medium text-primary">{t('nf.back')}</Link>}
    />
  )
}
