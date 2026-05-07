import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { expensesApi, paymentsApi, type Expense } from "../services/api";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Edit,
  Upload,
  CheckCircle,
  XCircle,
  Building2,
  CreditCard,
  QrCode,
  FileText,
  Download,
  Calendar,
  User,
  Tag,
} from "lucide-react";

export default function ExpenseDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, hasRole } = useAuth();
  const [expense, setExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPayModal, setShowPayModal] = useState(false);
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [paymentNote, setPaymentNote] = useState("");
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    loadExpense();
  }, [id]);

  const loadExpense = async () => {
    try {
      const response = await expensesApi.getById(id!);
      setExpense(response.data.expense);
    } catch (error) {
      toast.error("ไม่พบรายการค่าใช้จ่าย");
      navigate("/expenses");
    } finally {
      setLoading(false);
    }
  };

  const handlePay = async () => {
    if (!slipFile) {
      toast.error("กรุณาอัปโหลดสลิป");
      return;
    }

    setPaying(true);
    try {
      const formData = new FormData();
      formData.append("slip", slipFile);
      if (paymentNote) formData.append("note", paymentNote);

      await paymentsApi.markAsPaid(id!, formData);
      toast.success("บันทึกการจ่ายเงินสำเร็จ");
      setShowPayModal(false);
      loadExpense();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "บันทึกการจ่ายเงินไม่สำเร็จ");
    } finally {
      setPaying(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm("ต้องการยกเลิกรายการนี้ใช่หรือไม่?")) return;

    try {
      await expensesApi.delete(id!);
      toast.success("ยกเลิกรายการสำเร็จ");
      loadExpense();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "ยกเลิกรายการไม่สำเร็จ");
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-200 border-t-primary-600"></div>
      </div>
    );
  }

  if (!expense) return null;

  const canPay = hasRole(["payer", "admin"]) && expense.status === "pending_payment";
  const canCancel = hasRole(["admin"]) && expense.status !== "cancelled" && expense.status !== "paid";
  const canEdit =
    hasRole(["admin"]) ||
    (hasRole(["user"]) && expense.createdBy === user?.id && expense.status !== "paid");

  const evidenceFiles = expense.files?.filter((f) => f.fileType === "evidence") || [];
  const qrCodeFile = expense.files?.find((f) => f.fileType === "qr_code");
  const slipFiles = expense.files?.filter((f) => f.fileType === "payment_slip") || [];

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <button
          onClick={() => navigate("/expenses")}
          className="btn-ghost p-2 self-start"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">{expense.title}</h1>
          <p className="text-gray-500 flex items-center gap-2 mt-1">
            <Calendar size={16} />
            สร้างเมื่อ {format(new Date(expense.createdAt), "d MMMM yyyy HH:mm", { locale: th })}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {canEdit && (
            <button
              onClick={() => navigate(`/expenses/${id}/edit`)}
              className="btn-secondary"
            >
              <Edit size={18} />
              แก้ไข
            </button>
          )}
          {canPay && (
            <button
              onClick={() => setShowPayModal(true)}
              className="btn-success"
            >
              <CheckCircle size={18} />
              จ่ายเสร็จแล้ว
            </button>
          )}
          {canCancel && (
            <button
              onClick={handleCancel}
              className="btn-danger"
            >
              <XCircle size={18} />
              ยกเลิก
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Expense details */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">รายละเอียดค่าใช้จ่าย</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-1">
                <p className="text-sm text-gray-500">สถานะ</p>
                {getStatusBadge(expense.status)}
              </div>
              <div className="space-y-1">
                <p className="text-sm text-gray-500">ประเภท</p>
                <span className={expense.expenseType === "personal" ? "badge-personal" : "badge-company"}>
                  {expense.expenseType === "personal" ? "ส่วนตัว" : "บริษัท"}
                </span>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-gray-500">จำนวนเงิน</p>
                <p className="text-2xl font-bold text-gray-900">
                  ฿{parseFloat(expense.amount).toLocaleString()}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-gray-500">ผู้รับเงิน</p>
                <p className="font-medium text-gray-900">{expense.payeeName}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-gray-500">วิธีรับเงิน</p>
                <div className="flex items-center gap-2">
                  {expense.paymentMethod === "bank_account" ? (
                    <>
                      <Building2 size={18} className="text-gray-400" />
                      <span>เลขบัญชี</span>
                    </>
                  ) : (
                    <>
                      <QrCode size={18} className="text-gray-400" />
                      <span>QR Code</span>
                    </>
                  )}
                </div>
              </div>
              {expense.paymentMethod === "bank_account" && expense.bankAccountNumber && (
                <div className="space-y-1">
                  <p className="text-sm text-gray-500">เลขบัญชี</p>
                  <p className="font-mono font-medium text-gray-900 bg-gray-50 px-3 py-2 rounded-lg">
                    {expense.bankAccountNumber}
                  </p>
                </div>
              )}
              <div className="space-y-1">
                <p className="text-sm text-gray-500 flex items-center gap-2">
                  <User size={14} />
                  ผู้สร้างรายการ
                </p>
                <p className="font-medium text-gray-900">{expense.creator?.name}</p>
              </div>
              {expense.payer && (
                <div className="space-y-1">
                  <p className="text-sm text-gray-500 flex items-center gap-2">
                    <User size={14} />
                    ผู้จ่ายเงิน
                  </p>
                  <p className="font-medium text-gray-900">{expense.payer.name}</p>
                </div>
              )}
              {expense.paidAt && (
                <div className="space-y-1">
                  <p className="text-sm text-gray-500 flex items-center gap-2">
                    <Calendar size={14} />
                    วันที่จ่าย
                  </p>
                  <p className="font-medium text-gray-900">
                    {format(new Date(expense.paidAt), "d MMMM yyyy HH:mm", { locale: th })}
                  </p>
                </div>
              )}
            </div>

            {expense.tags && expense.tags.length > 0 && (
              <div className="mt-6 pt-6 border-t border-gray-100">
                <p className="text-sm text-gray-500 mb-3 flex items-center gap-2">
                  <Tag size={14} />
                  แท็ก
                </p>
                <div className="flex flex-wrap gap-2">
                  {expense.tags.map(({ tag }) => (
                    <span
                      key={tag.id}
                      className="px-3 py-1.5 text-sm rounded-full font-medium"
                      style={{
                        backgroundColor: tag.color + "20",
                        color: tag.color,
                      }}
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {expense.note && (
              <div className="mt-6 pt-6 border-t border-gray-100">
                <p className="text-sm text-gray-500 mb-2">หมายเหตุ</p>
                <p className="text-gray-700 bg-gray-50 p-4 rounded-lg">{expense.note}</p>
              </div>
            )}
          </div>

          {/* Files section */}
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">หลักฐานและไฟล์</h2>

            <div className="space-y-6">
              {/* Bank account */}
              {expense.paymentMethod === "bank_account" && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-3">เลขบัญชี</p>
                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                    <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center">
                      <CreditCard className="text-primary-600" size={24} />
                    </div>
                    <p className="font-mono text-lg font-medium">{expense.bankAccountNumber}</p>
                  </div>
                </div>
              )}

              {/* QR Code */}
              {(qrCodeFile || expense.paymentMethod === "qr_code") && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-3">QR Code</p>
                  {qrCodeFile ? (
                    <div className="inline-block p-4 bg-gray-50 rounded-xl">
                      <img
                        src={qrCodeFile.fileUrl}
                        alt="QR Code"
                        className="max-w-[200px] rounded-lg"
                      />
                    </div>
                  ) : (
                    <p className="text-gray-500">ไม่มีรูป QR Code</p>
                  )}
                </div>
              )}

              {/* Evidence files */}
              <div>
                <p className="text-sm font-medium text-gray-700 mb-3">หลักฐานก่อนจ่าย</p>
                {evidenceFiles.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {evidenceFiles.map((file) => (
                      <a
                        key={file.id}
                        href={file.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
                      >
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                          <FileText className="text-blue-600" size={20} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-700 truncate">
                            {file.originalFilename}
                          </p>
                          <p className="text-xs text-gray-500">คลิกเพื่อดู</p>
                        </div>
                        <Download size={16} className="text-gray-400" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm">ไม่มีหลักฐาน</p>
                )}
              </div>

              {/* Payment slips */}
              {slipFiles.length > 0 && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-3">สลิปการจ่ายเงิน</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {slipFiles.map((file) => (
                      <a
                        key={file.id}
                        href={file.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-4 bg-emerald-50 rounded-xl hover:bg-emerald-100 transition-colors"
                      >
                        <div className="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center">
                          <FileText className="text-emerald-600" size={20} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-emerald-700 truncate">
                            {file.originalFilename}
                          </p>
                          <p className="text-xs text-emerald-500">คลิกเพื่อดู</p>
                        </div>
                        <Download size={16} className="text-emerald-400" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="card p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">ข้อมูลเพิ่มเติม</h2>
            <div className="space-y-4">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Expense ID</p>
                <p className="font-mono text-sm text-gray-700 mt-1 break-all">{expense.id}</p>
              </div>
              <div className="pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-500 uppercase tracking-wider">สร้างเมื่อ</p>
                <p className="text-sm text-gray-700 mt-1">
                  {format(new Date(expense.createdAt), "d MMM yyyy HH:mm", { locale: th })}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">อัปเดตล่าสุด</p>
                <p className="text-sm text-gray-700 mt-1">
                  {format(new Date(expense.updatedAt), "d MMM yyyy HH:mm", { locale: th })}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Payment modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <h2 className="text-xl font-bold text-gray-900 mb-2">ยืนยันการจ่ายเงิน</h2>
            <p className="text-gray-600 mb-6">
              คุณกำลังจะจ่ายเงิน{" "}
              <span className="font-semibold text-gray-900">
                ฿{parseFloat(expense.amount).toLocaleString()}
              </span>{" "}
              ให้ <span className="font-semibold text-gray-900">{expense.payeeName}</span>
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
