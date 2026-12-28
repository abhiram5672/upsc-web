import { CaReaderView } from '@/components/features/current-affairs/ca-reader-view'

export default async function CurrentAffairsTopicPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const topicId = Number.parseInt(id, 10)
  return <CaReaderView topicId={Number.isFinite(topicId) ? topicId : -1} />
}
