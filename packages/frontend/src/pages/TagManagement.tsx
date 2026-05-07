import { useEffect, useState } from "react";
import { tagsApi, type Tag } from "../services/api";
import { format } from "date-fns";
import { th } from "date-fns/locale";
import toast from "react-hot-toast";
import { Plus, Edit, Trash2, X, Tags, Palette } from "lucide-react";

export default function TagManagement() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    color: "#3B82F6",
  });

  useEffect(() => {
    loadTags();
  }, []);

  const loadTags = async () => {
    setLoading(true);
    try {
      const response = await tagsApi.getAll();
      setTags(response.data.tags);
    } catch (error) {
      console.error("Failed to load tags:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingTag(null);
    setFormData({ name: "", color: "#3B82F6" });
    setShowModal(true);
  };

  const handleEdit = (tag: Tag) => {
    setEditingTag(tag);
    setFormData({ name: tag.name, color: tag.color });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("ต้องการลบแท็กนี้ใช่หรือไม่?")) return;

    try {
      await tagsApi.delete(id);
      toast.success("ลบแท็กสำเร็จ");
      loadTags();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "ลบแท็กไม่สำเร็จ");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingTag) {
        await tagsApi.update(editingTag.id, formData);
        toast.success("อัปเดตแท็กสำเร็จ");
      } else {
        await tagsApi.create(formData);
        toast.success("สร้างแท็กสำเร็จ");
      }
      setShowModal(false);
      loadTags();
    } catch (error: any) {
      toast.error(error.response?.data?.error || "ดำเนินการไม่สำเร็จ");
    }
  };

  const presetColors = [
    "#3B82F6",
    "#10B981",
    "#F59E0B",
    "#EF4444",
    "#8B5CF6",
    "#EC4899",
    "#06B6D4",
    "#84CC16",
    "#F97316",
    "#6366F1",
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">จัดการแท็ก</h1>
          <p className="text-gray-500 mt-1">จัดการแท็กสำหรับค่าใช้จ่าย</p>
        </div>
        <button onClick={handleCreate} className="btn-primary">
          <Plus size={18} />
          เพิ่มแท็ก
        </button>
      </div>

      {/* Tags grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-200 border-t-primary-600"></div>
        </div>
      ) : tags.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-gray-400">
          <Tags size={64} className="mb-4" />
          <p className="text-lg font-medium">ยังไม่มีแท็ก</p>
          <p className="text-sm mt-1">เริ่มสร้างแท็กแรกของคุณ</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tags.map((tag) => (
            <div key={tag.id} className="card p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: tag.color + "20" }}
                  >
                    <Palette size={20} style={{ color: tag.color }} />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{tag.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {format(new Date(tag.createdAt), "d MMM yyyy", { locale: th })}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => handleEdit(tag)}
                    className="btn-ghost p-2 text-gray-400 hover:text-primary-600"
                  >
                    <Edit size={16} />
                  </button>
                  <button
                    onClick={() => handleDelete(tag.id)}
                    className="btn-ghost p-2 text-gray-400 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <div
                  className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                  style={{ backgroundColor: tag.color }}
                />
                <span className="text-sm text-gray-500 font-mono">{tag.color}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="card w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-900">
                {editingTag ? "แก้ไขแท็ก" : "เพิ่มแท็ก"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="btn-ghost p-2"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="label">ชื่อแท็ก</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input"
                  placeholder="เช่น Ads, API, Shopee"
                  required
                />
              </div>

              <div>
                <label className="label">สี</label>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="w-12 h-10 rounded-lg cursor-pointer border-0"
                    />
                    <input
                      type="text"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="input flex-1 font-mono"
                      pattern="^#[0-9A-Fa-f]{6}$"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {presetColors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setFormData({ ...formData, color })}
                        className={`w-8 h-8 rounded-lg transition-all ${
                          formData.color === color
                            ? "ring-2 ring-offset-2 ring-primary-500 scale-110"
                            : "hover:scale-110"
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="label">ตัวอย่าง</label>
                <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-xl">
                  <div
                    className="w-10 h-10 rounded-xl"
                    style={{ backgroundColor: formData.color + "20" }}
                  >
                    <div className="w-full h-full flex items-center justify-center">
                      <Palette size={20} style={{ color: formData.color }} />
                    </div>
                  </div>
                  <span
                    className="px-4 py-2 rounded-full text-sm font-medium"
                    style={{
                      backgroundColor: formData.color + "20",
                      color: formData.color,
                    }}
                  >
                    {formData.name || "ตัวอย่างแท็ก"}
                  </span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="submit" className="btn-primary flex-1">
                  {editingTag ? "บันทึก" : "สร้าง"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary"
                >
                  ยกเลิก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
