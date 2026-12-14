import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../lib/apiClient';

export interface PreviewTransaction {
  transaction_type: 'create' | 'edit' | 'delete' | 'none';
  amount: number | null;
  transaction_date: string | null;
  description: string | null;
  category_id: number | null;
  category_name: string | null;
  matched_transaction_id: number | null;
  matched_description: string | null;
  valid: boolean;
  error: string | null;
}

export interface ApplyResult {
  status: 'created' | 'updated' | 'deleted' | 'skipped' | 'not_found' | 'error';
  client_ref?: string;
  transaction_id?: number;
  error?: string;
  reason?: string;
}

export function usePreviewImport() {
  return useMutation({
    mutationFn: async (text: string) =>
      apiRequest<{ dry_run: boolean; transactions: PreviewTransaction[] }>(
        'POST',
        '/ai/previewTransactions',
        { text, source: 'share' },
        undefined,
        true
      ),
  });
}

export function useApplyImport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (transactions: any[]) =>
      apiRequest<{ results: ApplyResult[] }>(
        'POST',
        '/ai/applyTransactions',
        { transactions },
        undefined,
        true
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/transactions'] });
      queryClient.invalidateQueries({
        queryKey: ['/api/transactions/summary'],
        exact: false,
      });
    },
  });
}
