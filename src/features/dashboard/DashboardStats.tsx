import React, { useEffect, useMemo, useState } from "react";
import {
  AutoAwesomeOutlined,
  ErrorOutline,
  Inventory2Outlined,
  MedicationOutlined,
  MessageOutlined,
  PersonOutline,
  ShoppingCartOutlined,
  SyncOutlined,
} from "@mui/icons-material";
import { inventoryAPI } from "../../api";
import { messagesAPI } from "../../api/messagesAPI";
import { useAuth } from "../../context/AuthContext";
import { usePharmacy } from "../../context/PharamcyContext";
import type { Message, MostRequestedItem } from "../../types/message";
import { useLanguage } from "../../context/LanguageContext";

type Period = "week" | "month" | "year";

interface DashboardData {
  messages: Message[];
  mostRequestedItem: MostRequestedItem | null;
  inventoryCount: number;
  inventoryMetrics: {
    outOfStockCount: number;
    lastInventoryUpload: string | null;
  };
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  caption?: string;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, icon, caption }) => (
  <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-500 dark:text-slate-400">{label}</p>
        <p className="mt-2 break-words text-2xl font-bold text-gray-900 dark:text-slate-100">{value}</p>
        {caption && <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">{caption}</p>}
      </div>
      <div className="shrink-0 rounded-lg bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
        {icon}
      </div>
    </div>
  </div>
);

const periodStart = (period: Period, now: Date) => {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (period === "week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  } else if (period === "month") {
    start.setDate(1);
  } else {
    start.setMonth(0, 1);
  }
  return start;
};

export const DashboardStats: React.FC = () => {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { pharmacy } = usePharmacy();
  const [period, setPeriod] = useState<Period>("month");
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const fetchDashboard = async () => {
      setError(null);
      try {
        const pharmacyId = pharmacy?.id ?? user?.pharmacy_id;
        if (!pharmacyId) throw new Error(t("dashboard.stats.loadError"));
        const [messages, mostRequestedItem, inventoryCount, inventoryMetrics] = await Promise.all([
          messagesAPI.getMessagesByPharmacy(),
          messagesAPI.getMostRequestedItem(),
          inventoryAPI.getInventoryCountByPharmacyId(),
          inventoryAPI.getDashboardMetrics(pharmacyId),
        ]);
        if (active) {
          setData({
            messages,
            mostRequestedItem,
            inventoryCount,
            inventoryMetrics,
          });
        }
      } catch (fetchError) {
        if (active) {
          setError(fetchError instanceof Error ? fetchError.message : t("dashboard.stats.loadError"));
        }
      }
    };

    void fetchDashboard();
    return () => {
      active = false;
    };
  }, [pharmacy?.id, t, user?.pharmacy_id]);

  const stats = useMemo(() => {
    if (!data) return null;
    const now = new Date();
    const start = periodStart(period, now);
    const messages = data.messages.filter((message) => {
      const createdAt = new Date(message.created_at);
      return !Number.isNaN(createdAt.getTime()) && createdAt >= start && createdAt <= now;
    });
    const incomingMessages = messages.filter((message) => [1, 2, 3, 4, 13].includes(Number(message.message_type)));
    const customers = new Map<string, number>();
    for (const message of incomingMessages) {
      const customer = message.from_number.trim();
      if (customer) customers.set(customer, (customers.get(customer) ?? 0) + 1);
    }

    const topCustomer = [...customers.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const imagePrescriptionCount = messages.filter((message) => [3, 4].includes(Number(message.message_type))).length;
    const processedPercentage = messages.length
      ? Math.round((imagePrescriptionCount / messages.length) * 100)
      : 0;
    const lastUpload = data.inventoryMetrics.lastInventoryUpload
      ? new Date(data.inventoryMetrics.lastInventoryUpload)
      : null;

    return {
      messageCount: messages.length,
      orderCount: messages.filter((message) => Number(message.message_type) === 11).length,
      topCustomer: topCustomer ?? t("dashboard.stats.noData"),
      topMedicine: data.mostRequestedItem?.name ?? t("dashboard.stats.noData"),
      imagePrescriptionCount,
      processedPercentage,
      failedCount: messages.filter((message) => Number(message.message_type) === 13).length,
      lastUpload: lastUpload
        && !Number.isNaN(lastUpload.getTime())
        ? new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short" }).format(lastUpload)
        : t("dashboard.stats.noData"),
    };
  }, [data, language, period, t]);

  const periodOptions: { value: Period; label: string }[] = [
    { value: "week", label: t("dashboard.stats.byWeek") },
    { value: "month", label: t("dashboard.stats.byMonth") },
    { value: "year", label: t("dashboard.stats.byYear") },
  ];

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
        {t("dashboard.stats.loadError")}: {error}
      </div>
    );
  }

  if (!data || !stats) {
    return <div className="rounded-xl border border-gray-200 bg-white p-5 text-sm text-gray-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">{t("dashboard.stats.loading")}</div>;
  }

  const messagingStats: StatCardProps[] = [
    { label: t("dashboard.stats.messages"), value: stats.messageCount, icon: <MessageOutlined /> },
    { label: t("dashboard.stats.topMedicine"), value: stats.topMedicine, icon: <MedicationOutlined /> },
    { label: t("dashboard.stats.topCustomer"), value: stats.topCustomer, icon: <PersonOutline /> },
    {
      label: t("dashboard.stats.aiProcessed"),
      value: stats.imagePrescriptionCount,
      caption: `${stats.processedPercentage}% ${t("dashboard.stats.ofMessages")}`,
      icon: <AutoAwesomeOutlined />,
    },
    { label: t("dashboard.stats.aiFailed"), value: stats.failedCount, icon: <ErrorOutline /> },
  ];
  const inventoryStats: StatCardProps[] = [
    { label: t("dashboard.stats.inventory"), value: data.inventoryCount, icon: <Inventory2Outlined /> },
    { label: t("dashboard.stats.orders"), value: stats.orderCount, icon: <ShoppingCartOutlined /> },
    { label: t("dashboard.stats.outOfStock"), value: data.inventoryMetrics.outOfStockCount, icon: <ErrorOutline /> },
    { label: t("dashboard.stats.lastInventoryUpload"), value: stats.lastUpload, icon: <SyncOutlined /> },
  ];

  return (
    <div className="space-y-7">
      <div className="flex justify-end">
        <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1 dark:border-slate-700 dark:bg-slate-800" role="group" aria-label={t("dashboard.stats.timePeriod")}>
          {periodOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setPeriod(option.value)}
              aria-pressed={period === option.value}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                period === option.value
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-gray-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-slate-100">{t("dashboard.stats.messagingGroup")}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {messagingStats.map((stat) => <StatCard key={stat.label} {...stat} />)}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-slate-100">{t("dashboard.stats.inventoryGroup")}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {inventoryStats.map((stat) => <StatCard key={stat.label} {...stat} />)}
        </div>
      </section>
    </div>
  );
};
