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
  CheckCircle,
  Copy,
  Eye,
  Download,
  Plus,
  Receipt,
  X,
  Banknote,
  CreditCard,
  QrCode,
  Upload,
  FileText,
  ExternalLink,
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

  const handleCopyBankAccount = async () => {
    if (!selectedExpense?.bankAccountNumber) {
      toast.error("ไม่พบเลขบัญชีของรายการนี้");
      return;
    }

    try {
      await navigator.clipboard.writeText(selectedExpense.bankAccountNumber);
      toast.success("คัดลอกเลขบัญชีแล้ว");
    } catch (error) {
      toast.error("คัดลอกเลขบัญชีไม่สำเร็จ");
    }
  };

  const handleCopyAmount = async () => {
    if (!selectedExpense) {
      toast.error("ไม่พบยอดเงินของรายการนี้");
      return;
    }

    try {
      await navigator.clipboard.writeText(selectedExpense.amount);
      toast.success("คัดลอกยอดเงินแล้ว");
    } catch {
      toast.error("คัดลอกยอดเงินไม่สำเร็จ");
    }
  };

  const renderBankAccountDetails = (expense: Expense) => (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3">
        <div className="rounded-lg bg-white px-3 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">ธนาคาร</p>
          <p className="mt-1 text-sm font-medium text-gray-900">{expense.bankName || "-"}</p>
        </div>
        <div className="rounded-lg bg-white px-3 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">ชื่อบัญชี</p>
          <p className="mt-1 break-words text-sm font-medium text-gray-900">{expense.bankAccountName || "-"}</p>
        </div>
        <div className="rounded-lg bg-white px-3 py-3">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">เลขบัญชี</p>
          <p className="mt-1 break-all font-mono text-sm font-medium text-gray-900">
            {expense.bankAccountNumber || "-"}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleCopyBankAccount}
        className="btn-secondary w-full sm:w-auto"
      >
        <Copy size={16} />
        คัดลอกเลขบัญชี
      </button>
    </div>
  );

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
  const pendingCount = expenses.filter((expense) => expense.status === "pending_payment").length;
  const paidCount = expenses.filter((expense) => expense.status === "paid").length;
  const totalAmount = expenses.reduce((sum, expense) => sum + parseFloat(expense.amount || "0"), 0);
  const selectedExpenseQrFile = selectedExpense?.files?.find((file) => file.fileType === "qr_code");
  const selectedExpenseQrIsPdf =
    selectedExpenseQrFile?.originalFilename.toLowerCase().endsWith(".pdf") ?? false;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">รายการค่าใช้จ่าย</h1>
          <p className="mt-1 text-gray-500">จัดการรายการค่าใช้จ่ายทั้งหมด</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          {hasRole(["payer", "admin", "accountant"]) && (
            <button onClick={handleExport} className="btn-secondary w-full sm:w-auto">
              <Download size={18} />
              <span>Export</span>
            </button>
          )}
          <Link to="/expenses/create" className="btn-primary w-full sm:w-auto">
            <Plus size={18} />
            สร้างรายการ
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">ทั้งหมด</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{pagination.total.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-amber-700">รอจ่าย</p>
          <p className="mt-2 text-2xl font-bold text-amber-900">{pendingCount.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-emerald-700">จ่ายแล้ว</p>
          <p className="mt-2 text-2xl font-bold text-emerald-900">{paidCount.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">ยอดในหน้านี้</p>
          <p className="mt-2 text-xl font-bold text-gray-900">฿{totalAmount.toLocaleString()}</p>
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
          <div className="flex gap-3 sm:shrink-0">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`btn-secondary w-full sm:w-auto ${hasActiveFilters ? "border-primary-300 bg-primary-50 text-primary-700" : ""}`}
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

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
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
            <div className="divide-y divide-gray-100 md:hidden">
              {expenses.map((expense) => (
                <div key={expense.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        {getStatusBadge(expense.status)}
                        <span className={expense.expenseType === "personal" ? "badge-personal" : "badge-company"}>
                          {expense.expenseType === "personal" ? "ส่วนตัว" : "บริษัท"}
                        </span>
                      </div>
                      <Link
                        to={`/expenses/${expense.id}`}
                        className="block truncate text-base font-semibold text-gray-900 hover:text-primary-700"
                      >
                        {expense.title}
                      </Link>
                      <p className="mt-1 truncate text-sm text-gray-500">{expense.payeeName}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-lg font-bold text-gray-900">
                        ฿{parseFloat(expense.amount).toLocaleString()}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {format(new Date(expense.createdAt), "d MMM yyyy", { locale: th })}
                      </p>
                    </div>
                  </div>

                  {expense.tags && expense.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {expense.tags.map(({ tag }) => (
                        <span
                          key={tag.id}
                          className="rounded-full px-2 py-0.5 text-xs font-medium"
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

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {hasRole(["payer", "admin"]) && expense.status === "pending_payment" && (
                      <button
                        onClick={() => openPayModal(expense)}
                        className="btn-success"
                      >
                        <Banknote size={16} />
                        จ่าย
                      </button>
                    )}
                    <Link
                      to={`/expenses/${expense.id}`}
                      className={`btn-secondary ${hasRole(["payer", "admin"]) && expense.status === "pending_payment" ? "" : "col-span-2"}`}
                    >
                      <Eye size={16} />
                      ดูรายละเอียด
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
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
              <div className="flex flex-col items-center justify-between gap-4 border-t border-gray-100 px-4 py-4 sm:flex-row sm:px-6">
                <p className="text-sm text-gray-500">
                  แสดง {(pagination.page - 1) * pagination.limit + 1} -{" "}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} จาก{" "}
                  {pagination.total} รายการ
                </p>
                <div className="flex max-w-full gap-2 overflow-x-auto">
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="card flex max-h-[calc(100dvh-1rem-env(safe-area-inset-bottom))] w-full max-w-md flex-col overflow-hidden rounded-t-3xl animate-in fade-in zoom-in-95 duration-200 sm:max-h-[calc(100dvh-2rem)] sm:rounded-xl">
            <div className="border-b border-gray-100 px-4 pb-4 pt-3 sm:px-6 sm:pt-5">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-300 sm:hidden"></div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">ยืนยันการจ่ายเงิน</p>
                  <h2 className="mt-1 truncate text-lg font-bold text-gray-900 sm:text-xl">
                    {selectedExpense.title}
                  </h2>
                  <p className="mt-1 truncate text-sm text-gray-600">
                    ให้ <span className="font-medium text-gray-900">{selectedExpense.payeeName}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="btn-ghost shrink-0 p-2"
                  aria-label="ปิดหน้าต่างจ่ายเงิน"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 rounded-2xl bg-gray-900 p-4 text-white">
                <p className="text-xs font-medium text-gray-300">ยอดที่ต้องจ่าย</p>
                <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <p className="text-3xl font-bold leading-none">
                    ฿{parseFloat(selectedExpense.amount).toLocaleString()}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyAmount}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-medium text-white hover:bg-white/20 sm:w-auto"
                  >
                    <Copy size={16} />
                    คัดลอกยอดเงิน
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:space-y-4 sm:px-6">
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-gray-900">ข้อมูลการรับเงิน</p>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-gray-600">
                    {selectedExpense.paymentMethod === "bank_account" ? "บัญชีธนาคาร" : "QR Code"}
                  </span>
                </div>

                {selectedExpense.paymentMethod === "bank_account" ? (
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-primary-100 p-2">
                      <CreditCard className="text-primary-600" size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-500">บัญชีธนาคาร</p>
                      <div className="mt-2">{renderBankAccountDetails(selectedExpense)}</div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-primary-100 p-2">
                        <QrCode className="text-primary-600" size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-gray-500">QR Code</p>
                        <p className="mt-1 text-sm text-gray-700">
                          ใช้ QR นี้สำหรับการชำระรายการนี้
                        </p>
                      </div>
                    </div>

                    {selectedExpenseQrFile ? (
                      selectedExpenseQrIsPdf ? (
                        <div className="space-y-2">
                          <a
                            href={selectedExpenseQrFile.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-3 rounded-lg bg-white px-4 py-3 text-sm font-medium text-primary-700 hover:bg-primary-50"
                          >
                            <span className="min-w-0 flex-1 truncate">{selectedExpenseQrFile.originalFilename}</span>
                            <ExternalLink size={16} className="shrink-0" />
                          </a>
                          <a
                            href={selectedExpenseQrFile.fileUrl}
                            download={selectedExpenseQrFile.originalFilename}
                            className="btn-secondary w-full sm:w-auto"
                          >
                            <Download size={16} />
                            ดาวน์โหลด QR
                          </a>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="rounded-xl bg-white p-3">
                            <img
                              src={selectedExpenseQrFile.fileUrl}
                              alt={`QR Code สำหรับ ${selectedExpense.payeeName}`}
                              className="mx-auto max-h-52 w-full max-w-[220px] rounded-lg object-contain sm:max-h-56"
                            />
                          </div>
                          <a
                            href={selectedExpenseQrFile.fileUrl}
                            download={selectedExpenseQrFile.originalFilename}
                            className="btn-secondary w-full sm:w-auto"
                          >
                            <Download size={16} />
                            ดาวน์โหลด QR
                          </a>
                        </div>
                      )
                    ) : (
                      <p className="rounded-lg bg-white px-3 py-2 text-sm text-red-500">
                        ไม่พบไฟล์ QR Code ของรายการนี้
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="label">
                  สลิปการโอน <span className="text-red-500">*</span>
                </label>
                <div className="rounded-2xl border-2 border-dashed border-primary-200 bg-primary-50/40 p-4 text-center transition-colors hover:border-primary-400">
                  {slipFile ? (
                    <div className="rounded-xl bg-white p-3">
                      <div className="mb-2 flex items-center justify-center gap-3">
                        <FileText className="shrink-0 text-primary-600" size={20} />
                        <span className="min-w-0 break-all font-medium text-gray-800">{slipFile.name}</span>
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
                    <label className="block cursor-pointer rounded-xl bg-white px-4 py-5">
                      <Upload className="mx-auto mb-2 text-primary-500" size={34} />
                      <p className="font-semibold text-gray-800">อัปโหลดสลิป</p>
                      <p className="mt-1 text-xs text-gray-500">รองรับรูปภาพหรือ PDF</p>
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

              <div>
                <label className="label">หมายเหตุ</label>
                <textarea
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  rows={2}
                  className="input resize-none"
                  placeholder="หมายเหตุเพิ่มเติม"
                />
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-3 border-t border-gray-100 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:flex-row sm:px-6 sm:pb-4">
              <button
                onClick={handlePay}
                disabled={paying || !slipFile}
                className="btn-success w-full flex-1"
              >
                {paying ? (
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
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
                className="btn-secondary hidden w-full sm:inline-flex sm:w-auto"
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
