'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function useSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await api.auth.logout().catch(() => undefined);
    queryClient.clear();
    router.replace('/login');
  }, [queryClient, router]);
}
