import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  lineUserId?: string;
  role: "user" | "payer" | "admin" | "accountant";
  status: "active" | "inactive";
  createdAt: string;
}

export interface Expense {
  id: string;
  title: string;
  expenseType: "personal" | "company";
  payeeName: string;
  amount: string;
  paymentMethod: "bank_account" | "qr_code";
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  qrCodeFileId?: string;
  status: "draft" | "pending_payment" | "paid" | "rejected" | "cancelled";
  note?: string;
  createdBy: string;
  paidBy?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
  creator?: User;
  payer?: User;
  tags?: { tag: Tag }[];
  files?: ExpenseFile[];
}

export interface ExpenseFile {
  id: string;
  expenseId: string;
  fileType: "evidence" | "qr_code" | "payment_slip";
  fileUrl: string;
  originalFilename: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

export interface CreateExpenseRequest {
  title: string;
  expenseType: "personal" | "company";
  payeeName: string;
  amount: number;
  paymentMethod: "bank_account" | "qr_code";
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  note?: string;
  tagIds?: string[];
}

export interface UpdateExpenseRequest extends Partial<CreateExpenseRequest> {}

export interface ExpenseFilters {
  status?: string;
  expenseType?: string;
  search?: string;
  tagId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

export const authApi = {
  login: (data: LoginRequest) => api.post("/auth/login", data),
  register: (data: RegisterRequest) => api.post("/auth/register", data),
  getMe: () => api.get("/auth/me"),
  getLineLoginUrl: () => "/api/auth/line/start",
};

export const expensesApi = {
  getAll: (filters?: ExpenseFilters) => api.get("/expenses", { params: filters }),
  getById: (id: string) => api.get(`/expenses/${id}`),
  create: (data: CreateExpenseRequest) => api.post("/expenses", data),
  update: (id: string, data: UpdateExpenseRequest) => api.put(`/expenses/${id}`, data),
  delete: (id: string) => api.delete(`/expenses/${id}`),
};

export const paymentsApi = {
  markAsPaid: (id: string, formData: FormData) =>
    api.post(`/payments/${id}/pay`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  uploadEvidence: (id: string, formData: FormData) =>
    api.post(`/payments/${id}/evidence`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  uploadQrCode: (id: string, formData: FormData) =>
    api.post(`/payments/${id}/qr-code`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
};

export const tagsApi = {
  getAll: () => api.get("/tags"),
  create: (data: { name: string; color?: string }) => api.post("/tags", data),
  update: (id: string, data: { name?: string; color?: string }) => api.put(`/tags/${id}`, data),
  delete: (id: string) => api.delete(`/tags/${id}`),
};

export const usersApi = {
  getAll: (params?: { page?: number; limit?: number; search?: string }) =>
    api.get("/users", { params }),
  getById: (id: string) => api.get(`/users/${id}`),
  create: (data: { name: string; email: string; phone?: string; password: string; role: string }) =>
    api.post("/users", data),
  update: (id: string, data: Partial<User>) => api.put(`/users/${id}`, data),
};

export const exportApi = {
  getCsv: (params?: { startDate?: string; endDate?: string; status?: string; expenseType?: string }) =>
    api.get("/export/csv", { params, responseType: "blob" }),
};

export default api;
