import React, { useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { PageWrapper } from "../components/layout/PageWrapper";
import { PlanManagement } from "../features/subscriptions/PlanManagement";
import { PharmacySubscriptionList } from "../features/subscriptions/PharmacySubscriptionList";
import { NewSubscription } from "../features/subscriptions/NewSubscription";
import { getRoleTheme } from "../utils/theme";

export const SubscriptionsPage: React.FC = () => {
  const { t } = useLanguage();
  const user = useAuth().user;
  const theme = getRoleTheme(user?.role_id);
  const [activeTab, setActiveTab] = useState<"pharmacies" | "plans">("pharmacies");
  const [refreshKey, setRefreshKey] = useState(0);

  const handleSuccess = () => {
    setRefreshKey(prev => prev + 1);
    setActiveTab("pharmacies");
  };

  return (
    <PageWrapper>
      <div className="p-2">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {t("subscriptions.title")}
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            {t("subscriptions.subtitle")}
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          <div className="border-b border-gray-200 bg-gray-100 px-6 dark:border-slate-700 dark:bg-slate-900/60">
            <nav className="-mb-px flex space-x-8" aria-label="Tabs">
              <button
                onClick={() => setActiveTab("pharmacies")}
                className={`whitespace-nowrap px-4 py-4 text-sm font-semibold transition-all duration-200 ${
                  activeTab === "pharmacies"
                    ? `${theme.active} shadow-sm`
                    : "border-transparent text-gray-700 hover:text-gray-700 dark:text-slate-300 dark:hover:text-slate-100"
                }`}
              >
                {t("layout.pharmacies")}
              </button>
              <button
                onClick={() => setActiveTab("plans")}
                className={`whitespace-nowrap px-4 py-4 text-sm font-semibold transition-all duration-200 ${
                  activeTab === "plans"
                    ? `${theme.active} shadow-sm`
                    : "border-transparent text-gray-700 hover:text-gray-700 dark:text-slate-300 dark:hover:text-slate-100"
                }`}
              >
                {t("subscriptions.plans")}
              </button>
            </nav>
          </div>

          <div className="bg-white p-6 dark:bg-slate-800">
            {activeTab === "pharmacies" ? (
              <>
                <NewSubscription onSuccess={handleSuccess} />
                <PharmacySubscriptionList key={refreshKey} />
              </>
            ) : (
              <PlanManagement />
            )}
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};
