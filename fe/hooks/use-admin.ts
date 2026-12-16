import { useQuery } from "@tanstack/react-query"
import api from "@/lib/api"

export function useDashboardStats() {
  return useQuery({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const { data } = await api.get("/stats/dashboard")
      return data.data // Return the 'data' property which holds the stats
    },
    refetchInterval: 30000, // 30 seconds
  })
}

export function useAllInvoices(filters: any) {
  return useQuery({
    queryKey: ["all-invoices", filters],
    queryFn: async () => {
      const { data } = await api.get("/invoices", { params: filters })
      // Transform to match component expectation
      return {
        invoices: data.data,
        total: data.pagination.total,
        hasMore: data.pagination.page * data.pagination.limit < data.pagination.total,
        summary: data.summary || { totalAmount: 0, totalRsAmount: 0, totalNetPayable: 0 },
      }
    },
    refetchInterval: 30000,
  })
}
export function useUsers() {
  return useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const { data } = await api.get("/auth")
      return data.data
    },
    refetchInterval: 60000,
  })
}

export function useUpdateUser() {
  return async (id: string, userData: any) => {
    const { data } = await api.patch(`/auth/${id}`, userData)
    return data.data
  }
}

export function useActivityLogs(filters?: any) {
  return useQuery({
    queryKey: ["activity-logs", filters],
    queryFn: async () => {
      const { data } = await api.get("/activity-logs", { params: filters })
      return data // Returns { success, total, count, grandTotal, data }
    },
    refetchInterval: 15000,
  })
}

