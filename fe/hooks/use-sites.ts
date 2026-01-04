import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import api from "@/lib/api"

export function useSites() {
    return useQuery({
        queryKey: ["sites"],
        queryFn: async () => {
            const { data } = await api.get("/sites")
            return data.data
        },
    })
}

export function useSite(id: string) {
    return useQuery({
        queryKey: ["sites", id],
        queryFn: async () => {
            if (!id) return null
            const { data } = await api.get(`/sites/${id}`)
            return data.data
        },
        enabled: !!id,
    })
}

export function useCreateSite() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: async (siteData: { name: string; location?: string; description?: string }) => {
            const { data } = await api.post("/sites", siteData)
            return data.data
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["sites"] })
        },
    })
}

export function useUpdateSite() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: async ({ id, ...siteData }: { id: string; name?: string; location?: string; status?: string }) => {
            const { data } = await api.patch(`/sites/${id}`, siteData)
            return data.data
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ["sites"] })
            queryClient.invalidateQueries({ queryKey: ["sites", variables.id] })
        },
    })
}

export function useDeleteSite() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: async (id: string) => {
            await api.delete(`/sites/${id}`)
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["sites"] })
        },
    })
}
