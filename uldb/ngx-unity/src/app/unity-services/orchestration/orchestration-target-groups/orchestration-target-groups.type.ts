export interface OrchestrationTarget {
  uuid: string;
  name?: string;
  ip_address?: string;
  os?: string;
  device_type?: string;
  ctype_id?: number | string;
}

export interface OrchestrationTargetGroup {
  uuid?: string;
  name: string;
  description?: string;
  group_type?: 'STATIC' | 'DYNAMIC';
  rules?: InventoryGroupRules;
  is_active: boolean;
  targets?: OrchestrationTarget[];
  target_count?: number;
  target_types?: string[];
  status_in_progress?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface InventoryGroupRule {
  field: 'name' | 'ip_address' | 'tag' | 'device_type' | 'cloud_account';
  operator: 'contains' | 'starts_with' | 'equals';
  value: string;
}

export interface InventoryGroupRules {
  all_inventory: boolean;
  match: 'ALL' | 'ANY';
  conditions: InventoryGroupRule[];
}
