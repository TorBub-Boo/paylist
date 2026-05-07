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
  X,
  XCircle,
  Building2,
  CreditCard,
  Copy,
  QrCode,
  FileText,
  Download,
  Calendar,
  ExternalLink,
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

  const handleCopyBankAccount = async () => {
    if (!expense?.bankAccountNumber) {
      toast.error("ไม่พบเลขบัญชีของรายการนี้");
      return;
    }

    try {
      await navigator.clipboard.writeText(expense.bankAccountNumber);
      toast.success("คัดลอกเลขบัญชีแล้ว");
    } catch {
      toast.error("คัดลอกเลขบัญชีไม่สำเร็จ");
    }
  };

  const handleCopyAmount = async () => {
    if (!expense) {
      toast.error("ไม่พบยอดเงินของรายการนี้");
      return;
    }

    try {
      await navigator.clipboard.writeText(expense.amount);
      toast.success("คัดลอกยอดเงินแล้ว");
    } catch {
      toast.error("คัดลอกยอดเงินไม่สำเร็จ");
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
  const qrCodeIsPdf = qrCodeFile?.originalFilename.toLowerCase().endsWith(".pdf") ?? false;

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
              {expense.paymentMethod === "bank_account" && (
                <>
                  <div className="space-y-1">
                    <p className="text-sm text-gray-500">ธนาคาร</p>
                    <p className="font-medium text-gray-900">{expense.bankName || "-"}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm text-gray-500">ชื่อบัญชี</p>
                    <p className="font-medium text-gray-900">{expense.bankAccountName || "-"}</p>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-sm text-gray-500">เลขบัญชี</p>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <p className="rounded-lg bg-gray-50 px-3 py-2 font-mono font-medium text-gray-900">
                        {expense.bankAccountNumber || "-"}
                      </p>
                      <button type="button" onClick={handleCopyBankAccount} className="btn-secondary w-full sm:w-auto">
                        <Copy size={16} />
                        คัดลอกเลขบัญชี
                      </button>
                    </div>
                  </div>
                </>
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
                  <p className="text-sm font-medium text-gray-700 mb-3">ข้อมูลบัญชี</p>
                  <div className="space-y-3 rounded-xl bg-gray-50 p-4">
                    <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center">
                      <CreditCard className="text-primary-600" size={24} />
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500">ธนาคาร</p>
                        <p className="mt-1 text-sm font-medium text-gray-900">{expense.bankName || "-"}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-gray-500">ชื่อบัญชี</p>
                        <p className="mt-1 text-sm font-medium text-gray-900">{expense.bankAccountName || "-"}</p>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="text-xs uppercase tracking-wide text-gray-500">เลขบัญชี</p>
                        <p className="mt-1 break-all font-mono text-lg font-medium">{expense.bankAccountNumber || "-"}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* QR Code */}
              {(qrCodeFile || expense.paymentMethod === "qr_code") && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-3">QR Code</p>
                  {qrCodeFile ? (
                    qrCodeIsPdf ? (
                      <div className="space-y-3">
                        <a
                          href={qrCodeFile.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-4 py-3 text-sm font-medium text-primary-700 hover:bg-primary-50"
                        >
                          <span className="min-w-0 flex-1 truncate">{qrCodeFile.originalFilename}</span>
                          <ExternalLink size={16} className="shrink-0" />
                        </a>
                        <a href={qrCodeFile.fileUrl} download={qrCodeFile.originalFilename} className="btn-secondary w-full sm:w-auto">
                          <Download size={16} />
                          ดาวน์โหลด QR
                        </a>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="inline-block rounded-xl bg-gray-50 p-4">
                          <img
                            src={qrCodeFile.fileUrl}
                            alt="QR Code"
                            className="max-w-[200px] rounded-lg"
                          />
                        </div>
                        <a href={qrCodeFile.fileUrl} download={qrCodeFile.originalFilename} className="btn-secondary w-full sm:w-auto">
                          <Download size={16} />
                          ดาวน์โหลด QR
                        </a>
                      </div>
                    )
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
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="card flex max-h-[calc(100dvh-1rem-env(safe-area-inset-bottom))] w-full max-w-md flex-col overflow-hidden rounded-t-3xl animate-in fade-in zoom-in-95 duration-200 sm:max-h-[calc(100dvh-2rem)] sm:rounded-xl">
            <div className="border-b border-gray-100 px-4 pb-4 pt-3 sm:px-6 sm:pt-5">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-300 sm:hidden"></div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">ยืนยันการจ่ายเงิน</p>
                  <h2 className="mt-1 truncate text-lg font-bold text-gray-900 sm:text-xl">
                    {expense.title}
                  </h2>
                  <p className="mt-1 truncate text-sm text-gray-600">
                    ให้ <span className="font-medium text-gray-900">{expense.payeeName}</span>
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
                    ฿{parseFloat(expense.amount).toLocaleString()}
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
                    {expense.paymentMethod === "bank_account" ? "บัญชีธนาคาร" : "QR Code"}
                  </span>
                </div>
                {expense.paymentMethod === "bank_account" ? (
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-primary-100 p-2">
                        <CreditCard className="text-primary-600" size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-gray-500">บัญชีธนาคาร</p>
                      </div>
                    </div>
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
                        <p className="mt-1 break-all font-mono text-sm font-medium text-gray-900">{expense.bankAccountNumber || "-"}</p>
                      </div>
                    </div>
                    <button type="button" onClick={handleCopyBankAccount} className="btn-secondary w-full sm:w-auto">
                      <Copy size={16} />
                      คัดลอกเลขบัญชี
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-primary-100 p-2">
                        <QrCode className="text-primary-600" size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-gray-500">QR Code</p>
                        <p className="mt-1 text-sm text-gray-700">ใช้ QR นี้สำหรับการชำระรายการนี้</p>
                      </div>
                    </div>
                    {qrCodeFile ? (
                      qrCodeIsPdf ? (
                        <div className="space-y-2">
                          <a
                            href={qrCodeFile.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-3 rounded-lg bg-white px-4 py-3 text-sm font-medium text-primary-700 hover:bg-primary-50"
                          >
                            <span className="min-w-0 flex-1 truncate">{qrCodeFile.originalFilename}</span>
                            <ExternalLink size={16} className="shrink-0" />
                          </a>
                          <a href={qrCodeFile.fileUrl} download={qrCodeFile.originalFilename} className="btn-secondary w-full sm:w-auto">
                            <Download size={16} />
                            ดาวน์โหลด QR
                          </a>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="rounded-xl bg-white p-3">
                            <img src={qrCodeFile.fileUrl} alt="QR Code" className="mx-auto max-h-52 w-full max-w-[220px] rounded-lg object-contain sm:max-h-56" />
                          </div>
                          <a href={qrCodeFile.fileUrl} download={qrCodeFile.originalFilename} className="btn-secondary w-full sm:w-auto">
                            <Download size={16} />
                            ดาวน์โหลด QR
                          </a>
                        </div>
                      )
                    ) : (
                      <p className="rounded-lg bg-white px-3 py-2 text-sm text-red-500">ไม่พบไฟล์ QR Code ของรายการนี้</p>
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
                        <span className="min-w-0 break-all font-medium text-gray-700">{slipFile.name}</span>
                      </div>
                      <button type="button" onClick={() => setSlipFile(null)} className="text-sm text-red-500 hover:text-red-700">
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
              <button onClick={handlePay} disabled={paying || !slipFile} className="btn-success w-full flex-1">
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
              <button onClick={() => setShowPayModal(false)} className="btn-secondary hidden w-full sm:inline-flex sm:w-auto">
                ยกเลิก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
