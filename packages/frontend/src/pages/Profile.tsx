import { useAuth } from "../context/AuthContext";
import { User, Mail, Phone, Shield, Calendar } from "lucide-react";
import { format } from "date-fns";
import { th } from "date-fns/locale";

export default function Profile() {
  const { user } = useAuth();

  if (!user) return null;

  const roleLabels: Record<string, string> = {
    user: "ผู้ใช้",
    payer: "ผู้จ่ายเงิน",
    admin: "ผู้ดูแลระบบ",
    accountant: "บัญชี",
  };

  const roleBadgeColors: Record<string, string> = {
    user: "bg-gray-100 text-gray-700",
    payer: "bg-blue-100 text-blue-700",
    admin: "bg-primary-100 text-primary-700",
    accountant: "bg-emerald-100 text-emerald-700",
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">โปรไฟล์</h1>
        <p className="text-gray-500 mt-1">ข้อมูลส่วนตัวของคุณ</p>
      </div>

      <div className="card overflow-hidden">
        {/* Header banner */}
        <div className="h-32 bg-gradient-to-r from-primary-500 to-primary-700"></div>

        <div className="px-6 pb-6">
          {/* Avatar */}
          <div className="-mt-16 mb-6">
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-xl border-4 border-white">
              <span className="text-white font-bold text-3xl">
                {user.name?.charAt(0).toUpperCase()}
              </span>
            </div>
          </div>

          <div className="space-y-1 mb-6">
            <h2 className="text-2xl font-bold text-gray-900">{user.name}</h2>
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${roleBadgeColors[user.role]}`}>
              {roleLabels[user.role] || user.role}
            </span>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm">
                <Mail className="text-gray-500" size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">อีเมล</p>
                <p className="font-medium text-gray-900">{user.email}</p>
              </div>
            </div>

            {user.phone && (
              <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm">
                  <Phone className="text-gray-500" size={20} />
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider">เบอร์โทร</p>
                  <p className="font-medium text-gray-900">{user.phone}</p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm">
                <Shield className="text-gray-500" size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider">สถานะ</p>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mt-1 ${
                  user.status === "active"
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-red-100 text-red-700"
                }`}>
                  {user.status === "active" ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
