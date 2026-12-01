import { supabase } from './supabase';

/** Convenience helpers for tenant-scoped queries */

export async function listByOrg<T = any>(table: string, orgId: string, orderBy = 'created_at') {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .eq('organization_id', orgId)
    .order(orderBy, { ascending: false });
  if (error) throw error;
  return (data || []) as T[];
}

export async function insertRow<T = any>(table: string, row: Record<string, unknown>) {
  const { data, error } = await supabase.from(table).insert(row).select().single();
  if (error) throw error;
  return data as T;
}

export async function updateRow(table: string, id: string, patch: Record<string, unknown>) {
  const { data, error } = await supabase.from(table).update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteRow(table: string, id: string) {
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw error;
}

export function subscribeToOrgTable(
  table: string,
  orgId: string,
  onChange: (rows: any[]) => void
) {
  // Initial load
  listByOrg(table, orgId).then(onChange).catch(console.error);

  const channel = supabase
    .channel(`${table}-${orgId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table, filter: `organization_id=eq.${orgId}` },
      async () => {
        try {
          const rows = await listByOrg(table, orgId);
          onChange(rows);
        } catch (e) {
          console.error(e);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
