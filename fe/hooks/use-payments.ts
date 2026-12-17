import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import api from "@/lib/api"

export function usePayments(filters?: any) {
  return useQuery({
    queryKey: ["payments", filters],
    queryFn: async () => {
      const { data } = await api.get("/payments", { params: filters })
      return {
        payments: data.data,
        total: data.pagination?.total || data.count || 0,
        hasMore:
          data.pagination
            ? data.pagination.page * data.pagination.limit < data.pagination.total
            : false,
      }
    },
  })
}

export function useCreatePayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (paymentData: any) => {
      const { data } = await api.post("/payments", paymentData)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] })
      queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
  })
}

export function useUpdatePayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const { data: res } = await api.put(`/payments/${id}`, data)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] })
      queryClient.invalidateQueries({ queryKey: ["ledger"] })
    },
  })
}

export function useCancelPayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.patch(`/payments/${id}/cancel`)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] })
    },
  })
}

export function useDeletePayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.delete(`/payments/${id}`)
      return data.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] })
    },
  })
}

export function useSupplierLedger(supplierId: string | null) {
  return useQuery({
    queryKey: ["ledger", supplierId],
    queryFn: async () => {
      const { data } = await api.get(`/payments/ledger/${supplierId}`)
      return data.data as LedgerEntry[]
    },
    enabled: !!supplierId,
    staleTime: 60_000, // Cache for 60 seconds — ledger data doesn't change that often
  })
}

export interface LedgerEntry {
  _id: string
  date: string
  issueDate?: string
  dueDate?: string | null
  type: "CHQ" | "TRT" | "VIR" | "RS" | "FAC"
  label: string
  reference: string
  rsRate?: number
  invoiceAmount?: number
  debit: number
  scheduledAmount?: number
  credit: number
  balance: number
  status: string
  isScheduled?: boolean
  remainingAmount?: number
  entryType: "payment" | "invoice" | "rs"
}
