import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { expensesApi, paymentsApi, tagsApi, type Tag } from "../services/api";
import toast from "react-hot-toast";
import { Upload, X, ArrowLeft, Receipt } from "lucide-react";

export default function CreateExpense() {
  const navigate = useNavigate();
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(false);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [qrCodeFile, setQrCodeFile] = useState<File | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    expenseType: "company" as "personal" | "company",
    payeeName: "",
    amount: "",
    paymentMethod: "bank_account" as "bank_account" | "qr_code",
    bankName: "",
    bankAccountName: "",
    bankAccountNumber: "",
    note: "",
    tagIds: [] as string[],
  });

  useEffect(() => {
    loadTags();
  }, []);

  const loadTags = async () => {
    try {
      const response = await tagsApi.getAll();
      setTags(response.data.tags);
    } catch (error) {
      console.error("Failed to load tags:", error);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleTagToggle = (tagId: string) => {
    setFormData((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(tagId)
        ? prev.tagIds.filter((id) => id !== tagId)
        : [...prev.tagIds, tagId],
    }));
  };

  const handleEvidenceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("ไฟล์ต้องมีขนาดไม่เกิน 10MB");
        return;
      }
      setEvidenceFile(file);
    }
  };

  const handleQrCodeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error("ไฟล์ต้องมีขนาดไม่เกิน 10MB");
        return;
      }
      setQrCodeFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      toast.error("กรุณากรอกชื่อค่าใช้จ่าย");
      return;
    }
    if (!formData.payeeName.trim()) {
      toast.error("กรุณากรอกชื่อผู้รับเงิน");
      return;
    }
    if (!formData.amount || parseFloat(formData.amount) <= 0) {
      toast.error("กรุณากรอกจำนวนเงินที่ถูกต้อง");
      return;
    }
    if (formData.paymentMethod === "bank_account" && !formData.bankName.trim()) {
      toast.error("กรุณากรอกชื่อธนาคาร");
      return;
    }
    if (formData.paymentMethod === "bank_account" && !formData.bankAccountName.trim()) {
      toast.error("กรุณากรอกชื่อบัญชี");
      return;
    }
    if (formData.paymentMethod === "bank_account" && !formData.bankAccountNumber.trim()) {
      toast.error("กรุณากรอกเลขบัญชี");
      return;
    }
    if (formData.paymentMethod === "qr_code" && !qrCodeFile) {
      toast.error("กรุณาอัปโหลดรูป QR Code");
      return;
    }

    setLoading(true);

    try {
      const response = await expensesApi.create({
        title: formData.title,
        expenseType: formData.expenseType,
        payeeName: formData.payeeName,
        amount: parseFloat(formData.amount),
        paymentMethod: formData.paymentMethod,
        bankName: formData.bankName || undefined,
        bankAccountName: formData.bankAccountName || undefined,
        bankAccountNumber: formData.bankAccountNumber || undefined,
        note: formData.note || undefined,
        tagIds: formData.tagIds.length > 0 ? formData.tagIds : undefined,
      });

      const expenseId = response.data.expense.id;

      if (evidenceFile) {
        const evidenceFormData = new FormData();
        evidenceFormData.append("evidence", evidenceFile);
        await paymentsApi.uploadEvidence(expenseId, evidenceFormData);
      }

      if (qrCodeFile) {
        const qrFormData = new FormData();
        qrFormData.append("qr_code", qrCodeFile);
        await paymentsApi.uploadQrCode(expenseId, qrFormData);
      }

      toast.success("สร้างค่าใช้จ่ายสำเร็จ");
      navigate(`/expenses/${expenseId}`);
    } catch (error: any) {
      toast.error(error.response?.data?.error || "สร้างค่าใช้จ่ายไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => navigate("/expenses")}
          className="btn-ghost p-2"
        >
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">สร้างค่าใช้จ่าย</h1>
          <p className="text-gray-500 mt-1">เพิ่มรายการค่าใช้จ่ายใหม่</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card p-6 sm:p-8 space-y-6">
          {/* Title */}
          <div>
            <label className="label">
              ชื่อค่าใช้จ่าย <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              className="input"
              placeholder="เช่น ค่า API, ค่าแพ็กของ, ค่าเดินทาง"
              required
            />
          </div>

          {/* Expense type */}
          <div>
            <label className="label">
              ประเภทค่าใช้จ่าย <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-3">
              <label className="flex-1 relative">
                <input
                  type="radio"
                  name="expenseType"
                  value="personal"
                  checked={formData.expenseType === "personal"}
                  onChange={handleChange}
                  className="peer sr-only"
                />
                <div className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-gray-200 cursor-pointer transition-all peer-checked:border-primary-500 peer-checked:bg-primary-50 hover:border-gray-300">
                  <span className="text-2xl">👤</span>
                  <span className="font-medium text-gray-700">ส่วนตัว</span>
                </div>
              </label>
              <label className="flex-1 relative">
                <input
                  type="radio"
                  name="expenseType"
                  value="company"
                  checked={formData.expenseType === "company"}
                  onChange={handleChange}
                  className="peer sr-only"
                />
                <div className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-gray-200 cursor-pointer transition-all peer-checked:border-primary-500 peer-checked:bg-primary-50 hover:border-gray-300">
                  <span className="text-2xl">🏢</span>
                  <span className="font-medium text-gray-700">บริษัท</span>
                </div>
              </label>
            </div>
          </div>

          {/* Payee name */}
          <div>
            <label className="label">
              จ่ายให้ใคร <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="payeeName"
              value={formData.payeeName}
              onChange={handleChange}
              className="input"
              placeholder="ชื่อบุคคล ร้านค้า บริษัท หรือ Vendor"
              required
            />
          </div>

          {/* Amount */}
          <div>
            <label className="label">
              จำนวนเงิน <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">
                ฿
              </span>
              <input
                type="number"
                name="amount"
                value={formData.amount}
                onChange={handleChange}
                step="0.01"
                min="0.01"
                className="input pl-10"
                placeholder="0.00"
                required
              />
            </div>
          </div>

          {/* Payment method */}
          <div>
            <label className="label">
              วิธีรับเงิน <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-3">
              <label className="flex-1 relative">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="bank_account"
                  checked={formData.paymentMethod === "bank_account"}
                  onChange={handleChange}
                  className="peer sr-only"
                />
                <div className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-gray-200 cursor-pointer transition-all peer-checked:border-primary-500 peer-checked:bg-primary-50 hover:border-gray-300">
                  <span className="text-2xl">🏦</span>
                  <span className="font-medium text-gray-700">เลขบัญชี</span>
                </div>
              </label>
              <label className="flex-1 relative">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="qr_code"
                  checked={formData.paymentMethod === "qr_code"}
                  onChange={handleChange}
                  className="peer sr-only"
                />
                <div className="flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-gray-200 cursor-pointer transition-all peer-checked:border-primary-500 peer-checked:bg-primary-50 hover:border-gray-300">
                  <span className="text-2xl">📱</span>
                  <span className="font-medium text-gray-700">QR Code</span>
                </div>
              </label>
            </div>
          </div>

          {/* Bank account number */}
          {formData.paymentMethod === "bank_account" && (
            <div className="space-y-4 rounded-2xl border border-gray-200 bg-gray-50 p-4 sm:p-5">
              <div>
                <p className="text-sm font-semibold text-gray-900">ข้อมูลบัญชีรับเงิน</p>
                <p className="mt-1 text-sm text-gray-500">
                  กรอกให้ครบเพื่อให้ฝ่ายจ่ายเห็นข้อมูลตอนชำระเงิน
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="label">
                    ธนาคาร <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="bankName"
                    value={formData.bankName}
                    onChange={handleChange}
                    className="input"
                    placeholder="เช่น กสิกรไทย, ไทยพาณิชย์"
                  />
                </div>

                <div>
                  <label className="label">
                    ชื่อบัญชี <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="bankAccountName"
                    value={formData.bankAccountName}
                    onChange={handleChange}
                    className="input"
                    placeholder="ชื่อเจ้าของบัญชี"
                  />
                </div>

                <div>
                  <label className="label">
                    เลขบัญชี <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="bankAccountNumber"
                    value={formData.bankAccountNumber}
                    onChange={handleChange}
                    className="input"
                    placeholder="xxx-x-xxxxx-x"
                  />
                </div>
              </div>
            </div>
          )}

          {/* QR Code upload */}
          {formData.paymentMethod === "qr_code" && (
            <div>
              <label className="label">
                รูป QR Code <span className="text-red-500">*</span>
              </label>
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-primary-400 transition-colors">
                {qrCodeFile ? (
                  <div className="flex items-center justify-center gap-4">
                    <img
                      src={URL.createObjectURL(qrCodeFile)}
                      alt="QR Code Preview"
                      className="max-h-32 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setQrCodeFile(null)}
                      className="btn-ghost p-2 text-red-500 hover:text-red-700"
                    >
                      <X size={20} />
                    </button>
                  </div>
                ) : (
                  <label className="cursor-pointer block">
                    <Upload className="mx-auto text-gray-400 mb-3" size={40} />
                    <p className="text-gray-600 font-medium">คลิกเพื่ออัปโหลดรูป QR Code</p>
                    <p className="text-sm text-gray-400 mt-1">JPG, PNG ไม่เกิน 10MB</p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleQrCodeChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Evidence upload */}
          <div>
            <label className="label">
              หลักฐานก่อนจ่าย <span className="text-gray-400 font-normal">(ไม่บังคับ)</span>
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-primary-400 transition-colors">
              {evidenceFile ? (
                <div className="flex items-center justify-center gap-4">
                  <div className="flex items-center gap-3">
                    <Receipt className="text-gray-400" size={24} />
                    <span className="text-gray-700 font-medium">{evidenceFile.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEvidenceFile(null)}
                    className="btn-ghost p-2 text-red-500 hover:text-red-700"
                  >
                    <X size={20} />
                  </button>
                </div>
              ) : (
                <label className="cursor-pointer block">
                  <Upload className="mx-auto text-gray-400 mb-3" size={40} />
                  <p className="text-gray-600 font-medium">คลิกเพื่ออัปโหลดหลักฐาน</p>
                  <p className="text-sm text-gray-400 mt-1">ใบเสร็จ, Invoice, รูปภาพ, PDF</p>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={handleEvidenceChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div>
              <label className="label">แท็ก</label>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleTagToggle(tag.id)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                      formData.tagIds.includes(tag.id)
                        ? "text-white shadow-md scale-105"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                    style={
                      formData.tagIds.includes(tag.id)
                        ? { backgroundColor: tag.color }
                        : undefined
                    }
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Note */}
          <div>
            <label className="label">หมายเหตุ</label>
            <textarea
              name="note"
              value={formData.note}
              onChange={handleChange}
              rows={3}
              className="input resize-none"
              placeholder="หมายเหตุเพิ่มเติม..."
            />
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-gray-100">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex-1 py-3"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  กำลังสร้าง...
                </div>
              ) : (
                "สร้างค่าใช้จ่าย"
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate("/expenses")}
              className="btn-secondary py-3"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
