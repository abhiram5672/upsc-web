'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { listCaCatalogRpc, type CaCatalog } from '@/lib/rpc/current-affairs'

export const CA_CATALOG_QUERY_KEY = ['current_affairs_catalog'] as const

export function useCurrentAffairsCatalog() {
  const supabase = createClient()

  return useQuery<CaCatalog, Error>({
    queryKey: CA_CATALOG_QUERY_KEY,
    queryFn: () => listCaCatalogRpc(supabase),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  })
}
