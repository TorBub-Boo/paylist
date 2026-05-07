import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { expensesApi, type Expense } from "../services/api";
import {
  Receipt,
  Clock,
  CheckCircle,
  XCircle,
  PlusCircle,
  TrendingUp,
  ArrowRight,
  Wallet,
} from "lucide-react";
import { format } from "date-fns";
import { th } from "date-fns/locale";

export default function Dashboard() {
  const { user, hasRole } = useAuth();
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    paid: 0,
    cancelled: 0,
  });
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [allExpenses, pendingExpenses, paidExpenses, cancelledExpenses] = await Promise.all([
        expensesApi.getAll({ limit: 5 }),
        expensesApi.getAll({ status: "pending_payment", limit: 1 }),
        expensesApi.getAll({ status: "paid", limit: 1 }),
        expensesApi.getAll({ status: "cancelled", limit: 1 }),
      ]);

      setRecentExpenses(allExpenses.data.expenses);
      setStats({
        total: allExpenses.data.pagination.total,
        pending: pendingExpenses.data.pagination.total,
        paid: paidExpenses.data.pagination.total,
        cancelled: cancelledExpenses.data.pagination.total,
      });
    } catch (error) {
      console.error("Failed to load dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      name: "รายการทั้งหมด",
      value: stats.total,
      icon: Receipt,
      color: "bg-blue-500",
      lightColor: "bg-blue-50",
      iconColor: "text-blue-600",
      borderColor: "border-blue-100",
    },
    {
      name: "รอจ่าย",
      value: stats.pending,
      icon: Clock,
      color: "bg-amber-500",
      lightColor: "bg-amber-50",
      iconColor: "text-amber-600",
      borderColor: "border-amber-100",
    },
    {
      name: "จ่ายแล้ว",
      value: stats.paid,
      icon: CheckCircle,
      color: "bg-emerald-500",
      lightColor: "bg-emerald-50",
      iconColor: "text-emerald-600",
      borderColor: "border-emerald-100",
    },
    {
      name: "ยกเลิก",
      value: stats.cancelled,
      icon: XCircle,
      color: "bg-red-500",
      lightColor: "bg-red-50",
      iconColor: "text-red-600",
      borderColor: "border-red-100",
    },
  ];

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

  return (
    <div className="space-y-6">
      {/* Welcome section */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-2xl p-6 sm:p-8 text-white shadow-xl shadow-primary-600/20">
        <h1 className="text-2xl sm:text-3xl font-bold">สวัสดี, {user?.name}</h1>
        <p className="mt-2 text-primary-100">สรุปข้อมูลค่าใช้จ่ายของคุณวันนี้</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {statCards.map((stat) => (
          <div
            key={stat.name}
            className={`card p-5 sm:p-6 ${stat.borderColor} border-l-4 hover:shadow-md transition-shadow duration-200`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">{stat.name}</p>
                <p className="text-2xl sm:text-3xl font-bold text-gray-900 mt-2">
                  {stat.value.toLocaleString()}
                </p>
              </div>
              <div className={`${stat.lightColor} p-3 rounded-xl`}>
                <stat.icon className={stat.iconColor} size={24} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick actions and recent expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick actions */}
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">ดำเนินการด่วน</h2>
          <div className="space-y-3">
            <Link
              to="/expenses/create"
              className="flex items-center gap-4 p-4 rounded-xl border-2 border-dashed border-primary-200 hover:border-primary-400 hover:bg-primary-50 transition-all duration-200 group"
            >
              <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center group-hover:bg-primary-200 transition-colors">
                <PlusCircle className="text-primary-600" size={24} />
              </div>
              <div>
                <p className="font-semibold text-primary-700">สร้างค่าใช้จ่ายใหม่</p>
                <p className="text-sm text-primary-500">เพิ่ิมรายการค่าใช้จ่าย</p>
              </div>
              <ArrowRight size={20} className="ml-auto text-primary-400 group-hover:translate-x-1 transition-transform" />
            </Link>

            {hasRole(["payer", "admin"]) && (
              <Link
                to="/expenses?status=pending_payment"
                className="flex items-center gap-4 p-4 rounded-xl border-2 border-dashed border-amber-200 hover:border-amber-400 hover:bg-amber-50 transition-all duration-200 group"
              >
                <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center group-hover:bg-amber-200 transition-colors">
                  <Wallet className="text-amber-600" size={24} />
                </div>
                <div>
                  <p className="font-semibold text-amber-700">รายการรอจ่าย</p>
                  <p className="text-sm text-amber-500">ตรวจสอบและจ่ายเงิน</p>
                </div>
                <ArrowRight size={20} className="ml-auto text-amber-400 group-hover:translate-x-1 transition-transform" />
              </Link>
            )}
          </div>
        </div>

        {/* Recent expenses */}
        <div className="lg:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">รายการล่าสุด</h2>
            <Link
              to="/expenses"
              className="text-sm text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1"
            >
              ดูทั้งหมด
              <ArrowRight size={16} />
            </Link>
          </div>

          {recentExpenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <Receipt size={48} className="mb-4" />
              <p className="font-medium">ยังไม่มีรายการ</p>
              <p className="text-sm mt-1">เริ่มสร้างค่าใช้จ่ายแรกของคุณ</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentExpenses.map((expense) => (
                <Link
                  key={expense.id}
                  to={`/expenses/${expense.id}`}
                  className="flex items-center gap-4 p-4 rounded-xl hover:bg-gray-50 transition-colors duration-200 group"
                >
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                    <Receipt className="text-gray-500" size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{expense.title}</p>
                    <p className="text-sm text-gray-500">
                      {expense.payeeName} •{" "}
                      {format(new Date(expense.createdAt), "d MMM yyyy", { locale: th })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">
                      ฿{parseFloat(expense.amount).toLocaleString()}
                    </p>
                    {getStatusBadge(expense.status)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
