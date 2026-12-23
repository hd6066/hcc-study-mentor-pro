import { Card } from '../components/common/Card'
import { EmptyState } from '../components/common/EmptyState'
import { useT } from '../i18n/store'
import type { NavItem } from '../app/nav'

export default function ModulePage({ item }: { item: NavItem }) {
  const t = useT()
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{t(`nav.${item.id}`)}</h1>
      <Card>
        <EmptyState icon={item.icon} title={t('mod.empty')} description={t('mod.emptyDesc', { desc: t(`navDesc.${item.id}`) })} />
      </Card>
    </div>
  )
}
