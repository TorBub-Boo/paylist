import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { expensesApi, paymentsApi, tagsApi, type Expense, type Tag, type Pagination } from "../services/api";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import {
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  Download,
  Plus,
  Receipt,
  X,
  Banknote,
  Upload,
  FileText,
} from "lucide-react";
import { exportApi } from "../services/api";
import toast from "react-hot-toast";

export default function ExpenseList() {
  const { hasRole } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [paymentNote, setPaymentNote] = useState("");
  const [paying, setPaying] = useState(false);

  const [filters, setFilters] = useState({
    status: searchParams.get("status") || "",
    expenseType: searchParams.get("expenseType") || "",
    search: searchParams.get("search") || "",
    tagId: searchParams.get("tagId") || "",
    startDate: searchParams.get("startDate") || "",
    endDate: searchParams.get("endDate") || "",
  });

  useEffect(() => {
    loadTags();
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [searchParams]);

  const loadTags = async () => {
    try {
      const response = await tagsApi.getAll();
      setTags(response.data.tags);
    } catch (error) {
      console.error("Failed to load tags:", error);
    }
  };

  const loadExpenses = async () => {
    setLoading(true);
    try {
      const params: any = {};
      searchParams.forEach((value, key) => {
        if (value) params[key] = value;
      });
      params.page = parseInt(searchParams.get("page") || "1");
      params.limit = 20;

      const response = await expensesApi.getAll(params);
      setExpenses(response.data.expenses);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error("Failed to load expenses:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const applyFilters = () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    params.set("page", "1");
    setSearchParams(params);
  };

  const clearFilters = () => {
    setFilters({
      status: "",
      expenseType: "",
      search: "",
      tagId: "",
      startDate: "",
      endDate: "",
    });
    setSearchParams({});
  };

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", page.toString());
    setSearchParams(params);
  };

  const handleExport = async () => {
    try {
      const params: any = {};
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.status) params.status = filters.status;
      if (filters.expenseType) params.expenseType = filters.expenseType;

      const response = await exportApi.getCsv(params);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `expenses_${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success("Export สำเร็จ");
    } catch (error) {
      toast.error("Export ไม่สำเร็จ");
    }
  };

  const openPayModal = (expense: Expense) => {
    setSelectedExpense(expense);
    setSlipFile(null);
    setPaymentNote("");
    setShowPayModal(true);
  };

  const handlePay = async () => {
    if (!selectedExpense || !slipFile) {
      toast.error("กรุณาอัปโหลดสลิป");
      return;
    }

    setPaying(true);
    try {
      const formData = new FormData();
      formData.append("slip", slipFile);
      if (paymentNote) formData.append("note", paymentNote);

      await paymentsApi.markAsPaid(selectedExpense.id, formData);
      toast.success("บันทึกการจ่ายเงินสำเร็จ");
      setShowPayModal(false);
      setSelectedExpense(null);
      loadExpenses();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "บันทึกการจ่ายเงินไม่สำเร็จ");
    } finally {
      setPaying(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending_payment":
        return <span className="badge-pending">รอจ่าย</span>;
      case "paid":
        return <span className="badge-paid">จ่ายแล้ว</span>;
      case "cancelled":
        return <span className="badge-cancelled">ยกเลิก</span>;
      default:
        return <span className="badge bg-gray-100 text-gray-700">{status}</span>;
    }
  };

  const hasActiveFilters = Object.values(filters).some((v) => v);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">รายการค่าใช้จ่าย</h1>
          <p className="text-gray-500 mt-1">จัดการรายการค่าใช้จ่ายทั้งหมด</p>
        </div>
        <div className="flex gap-3">
          {hasRole(["payer", "admin", "accountant"]) && (
            <button onClick={handleExport} className="btn-secondary">
              <Download size={18} />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
          )}
          <Link to="/expenses/create" className="btn-primary">
            <Plus size={18} />
            สร้างค่าใช้จ่าย
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="ค้นหาชื่อค่าใช้จ่าย หรือผู้รับเงิน..."
              value={filters.search}
              onChange={(e) => handleFilterChange("search", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              className="input pl-10"
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`btn-secondary ${hasActiveFilters ? "border-primary-300 bg-primary-50 text-primary-700" : ""}`}
            >
              <Filter size={18} />
              ตัวกรอง
              {hasActiveFilters && (
                <span className="w-2 h-2 bg-primary-500 rounded-full"></span>
              )}
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="label">สถานะ</label>
                <select
                  value={filters.status}
                  onChange={(e) => handleFilterChange("status", e.target.value)}
                  className="input"
                >
                  <option value="">ทั้งหมด</option>
                  <option value="pending_payment">รอจ่าย</option>
                  <option value="paid">จ่ายแล้ว</option>
                  <option value="cancelled">ยกเลิก</option>
                </select>
              </div>

              <div>
                <label className="label">ประเภท</label>
                <select
                  value={filters.expenseType}
                  onChange={(e) => handleFilterChange("expenseType", e.target.value)}
                  className="input"
                >
                  <option value="">ทั้งหมด</option>
                  <option value="personal">ส่วนตัว</option>
                  <option value="company">บริษัท</option>
                </select>
              </div>

              <div>
                <label className="label">แท็ก</label>
                <select
                  value={filters.tagId}
                  onChange={(e) => handleFilterChange("tagId", e.target.value)}
                  className="input"
                >
                  <option value="">ทั้งหมด</option>
                  {tags.map((tag) => (
                    <option key={tag.id} value={tag.id}>
                      {tag.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">วันที่เริ่มต้น</label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) => handleFilterChange("startDate", e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label className="label">วันที่สิ้นสุด</label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => handleFilterChange("endDate", e.target.value)}
                  className="input"
                />
              </div>

              <div className="flex items-end gap-2">
                <button onClick={applyFilters} className="btn-primary flex-1">
                  ค้นหา
                </button>
                <button onClick={clearFilters} className="btn-secondary">
                  <X size={18} />
                  ล้าง
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-200 border-t-primary-600"></div>
          </div>
        ) : expenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <Receipt size={64} className="mb-4" />
            <p className="text-lg font-medium">ไม่พบรายการค่าใช้จ่าย</p>
            <p className="text-sm mt-1">ลองเปลี่ยนตัวกรองหรือสร้างรายการใหม่</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      ชื่อค่าใช้จ่าย
                    </th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                      ผู้รับเงิน
                    </th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      จำนวนเงิน
                    </th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden md:table-cell">
                      ประเภท
                    </th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      สถานะ
                    </th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                      วันที่
                    </th>
                    <th className="px-4 sm:px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      ดำเนินการ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {expenses.map((expense) => (
                    <tr key={expense.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 sm:px-6 py-4">
                        <p className="font-medium text-gray-900">{expense.title}</p>
                        {expense.tags && expense.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {expense.tags.map(({ tag }) => (
                              <span
                                key={tag.id}
                                className="px-2 py-0.5 text-xs rounded-full font-medium"
                                style={{
                                  backgroundColor: tag.color + "20",
                                  color: tag.color,
                                }}
                              >
                                {tag.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 sm:px-6 py-4 text-gray-600 hidden sm:table-cell">
                        {expense.payeeName}
                      </td>
                      <td className="px-4 sm:px-6 py-4 font-semibold text-gray-900">
                        ฿{parseFloat(expense.amount).toLocaleString()}
                      </td>
                      <td className="px-4 sm:px-6 py-4 hidden md:table-cell">
                        <span className={expense.expenseType === "personal" ? "badge-personal" : "badge-company"}>
                          {expense.expenseType === "personal" ? "ส่วนตัว" : "บริษัท"}
                        </span>
                      </td>
                      <td className="px-4 sm:px-6 py-4">
                        {getStatusBadge(expense.status)}
                      </td>
                      <td className="px-4 sm:px-6 py-4 text-gray-600 text-sm hidden lg:table-cell">
                        {format(new Date(expense.createdAt), "d MMM yyyy", { locale: th })}
                      </td>
                      <td className="px-4 sm:px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {hasRole(["payer", "admin"]) && expense.status === "pending_payment" && (
                            <button
                              onClick={() => openPayModal(expense)}
                              className="btn-ghost text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <Banknote size={16} />
                              <span className="hidden sm:inline">จ่าย</span>
                            </button>
                          )}
                          <Link
                            to={`/expenses/${expense.id}`}
                            className="btn-ghost text-primary-600 hover:text-primary-700 hover:bg-primary-50"
                          >
                            <Eye size={16} />
                            <span className="hidden sm:inline">ดู</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 py-4 border-t border-gray-100">
                <p className="text-sm text-gray-500">
                  แสดง {(pagination.page - 1) * pagination.limit + 1} -{" "}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} จาก{" "}
                  {pagination.total} รายการ
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handlePageChange(pagination.page - 1)}
                    disabled={pagination.page === 1}
                    className="btn-secondary p-2"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                    const page = i + 1;
                    return (
                      <button
                        key={page}
                        onClick={() => handlePageChange(page)}
                        className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                          pagination.page === page
                            ? "bg-primary-600 text-white shadow-sm"
                            : "btn-secondary"
                        }`}
                      >
                        {page}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => handlePageChange(pagination.page + 1)}
                    disabled={pagination.page === pagination.totalPages}
                    className="btn-secondary p-2"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Payment modal */}
      {showPayModal && selectedExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <h2 className="text-xl font-bold text-gray-900 mb-2">ยืนยันการจ่ายเงิน</h2>
            <p className="text-gray-600 mb-6">
              คุณกำลังจะจ่ายเงิน{" "}
              <span className="font-semibold text-gray-900">
                ฿{parseFloat(selectedExpense.amount).toLocaleString()}
              </span>{" "}
              ให้ <span className="font-semibold text-gray-900">{selectedExpense.payeeName}</span>
            </p>

            <div className="mb-4">
              <label className="label">
                อัปโหลดสลิป <span className="text-red-500">*</span>
              </label>
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-4 text-center hover:border-primary-400 transition-colors">
                {slipFile ? (
                  <div>
                    <div className="flex items-center justify-center gap-3 mb-2">
                      <FileText className="text-gray-400" size={20} />
                      <span className="text-gray-700 font-medium">{slipFile.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSlipFile(null)}
                      className="text-sm text-red-500 hover:text-red-700"
                    >
                      ลบไฟล์
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer block">
                    <Upload className="mx-auto text-gray-400 mb-2" size={32} />
                    <p className="text-gray-600 font-medium">คลิกเพื่ออัปโหลดสลิป</p>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => setSlipFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="mb-6">
              <label className="label">หมายเหตุ</label>
              <textarea
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                rows={2}
                className="input resize-none"
                placeholder="หมายเหตุการจ่าย..."
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={handlePay}
                disabled={paying || !slipFile}
                className="btn-success flex-1"
              >
                {paying ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                    กำลังบันทึก...
                  </div>
                ) : (
                  <>
                    <CheckCircle size={18} />
                    ยืนยันจ่ายเงิน
                  </>
                )}
              </button>
              <button
                onClick={() => setShowPayModal(false)}
                className="btn-secondary"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
