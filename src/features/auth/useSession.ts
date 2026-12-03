import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api/client";
import type { AuthMeResponse } from "@shared/types/api";

export function useSession() {
  return useQuery({
    queryKey: ["session"],
    queryFn: () => api<AuthMeResponse>("/api/auth/me"),
    staleTime: 30_000,
  });
}