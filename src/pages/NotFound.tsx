import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { EmptyState } from '../components/common/EmptyState'

export default function NotFound() {
  return (
    <EmptyState
      icon={Compass}
      title="This page does not exist"
      description="The link may be old or mistyped."
      action={<Link to="/" className="text-sm font-medium text-primary">Back to Home</Link>}
    />
  )
}
