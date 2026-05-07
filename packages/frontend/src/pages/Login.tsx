import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";
import { Eye, EyeOff, MessageCircle, Receipt } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const lineStatus = searchParams.get("line");
    if (!lineStatus) return;

    const messages: Record<string, string> = {
      pending: "บัญชี LINE ถูกส่งให้แอดมินอนุมัติแล้ว",
      not_configured: "ยังไม่ได้ตั้งค่า LINE Login",
      invalid_state: "LINE Login ไม่สำเร็จ กรุณาลองใหม่",
      token_failed: "LINE Login ไม่สำเร็จ กรุณาลองใหม่",
      profile_failed: "อ่านข้อมูล LINE ไม่สำเร็จ",
      error: "LINE Login ไม่สำเร็จ กรุณาลองใหม่",
    };

    const message = messages[lineStatus] || "LINE Login ไม่สำเร็จ";
    if (lineStatus === "pending") {
      toast.success(message);
    } else {
      toast.error(message);
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await login(email, password);
      toast.success("เข้าสู่ระบบสำเร็จ");
      navigate("/");
    } catch (error: any) {
      toast.error(error.response?.data?.error || "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-primary-50 p-4">
      <div className="w-full max-w-md">
        <div className="card p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary-600 rounded-2xl shadow-lg shadow-primary-600/30 mb-4">
              <Receipt className="text-white" size={32} />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">ListPay</h1>
            <p className="text-gray-500 mt-2">ระบบจัดการค่าใช้จ่าย</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label">อีเมล</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="your@email.com"
                required
              />
            </div>

            <div>
              <label className="label">รหัสผ่าน</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pr-10"
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  กำลังเข้าสู่ระบบ...
                </div>
              ) : (
                "เข้าสู่ระบบ"
              )}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-gray-200"></div>
            <span className="text-xs font-medium text-gray-400">หรือ</span>
            <div className="h-px flex-1 bg-gray-200"></div>
          </div>

          <a
            href="/api/auth/line/start"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#06C755] px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#05b64d] focus:outline-none focus:ring-2 focus:ring-[#06C755]/40 focus:ring-offset-2"
          >
            <MessageCircle size={18} />
            เข้าสู่ระบบด้วย LINE
          </a>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              ยังไม่มีบัญชี?{" "}
              <Link to="/register" className="text-primary-600 hover:text-primary-700 font-semibold">
                สมัครสมาชิก
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
