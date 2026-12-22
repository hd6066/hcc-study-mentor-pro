import { Card } from '../components/common/Card'
import { EmptyState } from '../components/common/EmptyState'
import type { NavItem } from '../app/nav'

export default function ModulePage({ item }: { item: NavItem }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">{item.label}</h1>
      <Card>
        <EmptyState
          icon={item.icon}
          title="Nothing recorded yet"
          description={`${item.description} This screen fills in as you add real data.`}
        />
      </Card>
    </div>
  )
}
