import axios from 'axios';
import api from './axios';
import * as XLSX from 'xlsx';

export interface InventoryUploadResponse {
  success: boolean;
  message: string;
  importedCount?: number;
  inserted?: number;
  updated?: number;
}

export interface InventoryItem {
  id: string;
  pharmacy_id: number;
  drug_code: string | null;
  en_name: string | null;
  ar_name: string | null;
  price: number | null;
  units_count: number | null;
  dosage_form: string | null;
  drug_type: string | null;
  active_material: string | null;
  quantity: number | null;
}

export interface InventoryPage {
  data: InventoryItem[];
  meta: { total: number; page: number; limit: number; lastPage: number };
}

export interface InventoryDashboardMetrics {
  outOfStockCount: number;
  lastInventoryUpload: string | null;
}

export type InventoryUpdate = Omit<InventoryItem, 'id' | 'pharmacy_id' | 'drug_code' | 'quantity'> & {
  quantity: 0 | 1;
};

export type InventoryCreate = InventoryUpdate;

export interface DrugCardEntry {
  a_name?: string;
  e_name?: string;
  dosage_form: string;
  normalizedDosageForm:string
  active?: string
}

export interface InventoryCompletionItem {
  index: number;
  drug_code?: string | null;
  ar_name: string | null;
  en_name: string | null;
  dosage_form: string | null;
  units_count: number | string | null;
  active_material: string | null;
}

export interface InventoryCompletionResult {
  index: number;
  ar_name: string | null;
  en_name: string | null;
  dosage_form: string | null;
  units_count: number | null;
  active_material: string | null;
}

const postWithRateLimitRetry = async <T,>(url: string, data: unknown): Promise<T> => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await api.post<T>(url, data);
      return response.data;
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 429 || attempt >= 3) {
        throw error;
      }

      const retryAfter = Number(error.response.headers['retry-after']);
      const rateLimitReset = Number(error.response.headers['ratelimit-reset']);
      const delaySeconds = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter
        : Number.isFinite(rateLimitReset) && rateLimitReset > 0
          ? rateLimitReset
          : 60;
      await new Promise(resolve => setTimeout(resolve, delaySeconds * 1000 + 250));
    }
  }
};

export const inventoryAPI = {
  /**
   * Upload inventory file (CSV or Excel)
   */
  // uploadInventory: async (file: File): Promise<InventoryUploadResponse> => {
  //   const formData = new FormData();
  //   formData.append('file', file);

  //   const response = await api.post<InventoryUploadResponse>(
  //     '/inventory/upload',
  //     formData
  //   );
  //   return response.data;
  // },

  /**
   * Upload processed inventory rows (JSON) prepared by frontend
   */
  uploadProcessed: async (
    rows: Array<Record<string, unknown>>,
    pharmacy_id: number
  ): Promise<InventoryUploadResponse> => {
    return postWithRateLimitRetry<InventoryUploadResponse>('/inventory/upload', {
      rows,
      pharmacy_id,
    });
  },

  completeMissingItemsWithAI: async (
    items: InventoryCompletionItem[]
  ): Promise<InventoryCompletionResult[]> => {
    const response = await postWithRateLimitRetry<{ items: InventoryCompletionResult[] }>(
      '/inventory/complete-missing',
      { items }
    );
    return response.items;
  },

  /**
   * Get DrugCard data from local file
   */
  getDrugCardData: async (): Promise<DrugCardEntry[]> => {
    // Load DrugCard.xlsx from public/ so frontend handles fuzzy matching locally
    const res = await fetch('/DrugCard.xlsx');
    if (!res.ok) throw new Error('Failed to fetch DrugCard.xlsx');
    const buffer = await res.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(sheet) as DrugCardEntry[];
    return data;
  },

  /**
   * Get inventory list with pagination and filtering
   */
  getInventory: async (params?: {
    page?: number;
    limit?: number;
    search: string;
    stock?: 'all' | 'in' | 'out';
  }): Promise<InventoryPage> => {
    const response = await api.get<InventoryPage>('/inventory', { params });
    return response.data;
  },

  getInventoryByDrugCode: async (drugCode: string): Promise<InventoryItem | null> => {
    const response = await api.get<{ data: InventoryItem | null }>('/inventory/search/drug-code', {
      params: { drug_code: drugCode },
    });
    return response.data.data;
  },

  /**
   * Update an inventory item without changing its id or pharmacy.
   */
  updateInventory: async (id: string, data: InventoryUpdate) => {
    const response = await api.patch<{ success: boolean; message: string; data: InventoryItem }>(
      `/inventory/update/${encodeURIComponent(id)}`,
      data,
    );
    return response.data;
  },

  createInventory: async (data: InventoryCreate) => {
    const response = await api.post<{ success: boolean; message: string; data: InventoryItem }>(
      '/inventory',
      data,
    );
    return response.data;
  },

  /**
   * Get Inventory for a pharmacy
   */
  getInventoryCountByPharmacyId:async()=>{
   const response = await api.get<number>('/inventory/pharmacy');
   return response.data
  },
  getDashboardMetrics: async (pharmacyId: number): Promise<InventoryDashboardMetrics> => {
    const response = await api.get<InventoryDashboardMetrics>(
      `/inventory/dashboard-metrics/${pharmacyId}`,
    );
    return response.data;
  },
  /**
   * Delete inventory item
   */
  deleteInventory: async (id: string) => {
    await api.delete(`/inventory/${id}`);
  },
};
