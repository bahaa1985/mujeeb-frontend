import React, { useState } from "react";
import { PageWrapper } from "../components/layout/PageWrapper";
import { NewPharmacy } from "../features/pharmacy/NewPharmacy";
import { PharmaciesList } from "../features/pharmacy/PharmaciesList";
import {useAuth} from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {getRoleTheme} from "../utils/theme";
export const PharmacyPage: React.FC = () => {
  const { t } = useLanguage();
  const tabs = [
    { label: t("pharmacy.listTab"), value: "list" },
    { label: t("pharmacy.newTab"), value: "new" },
  ];
  const [selectedTab, setSelectedTab] = useState<"list" | "new">("list");
  const user = useAuth().user;
  const theme = getRoleTheme(user?.role_id); // Assuming role_id 2 for pharmacy, adjust as needed
  return (
    <PageWrapper>
      <div className="space-y-8 rounded-3xl bg-gray-50 p-6 text-gray-700 dark:bg-slate-900 dark:text-slate-100">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-700 dark:text-slate-100 sm:text-4xl">
            {t("pharmacy.title")}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-gray-700 dark:text-slate-300 sm:text-base">
            {t("pharmacy.subtitle")}
          </p>
          <div className="mt-6 sm:mt-8">
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
              <div className="border-b border-gray-200 bg-gray-100 px-6 dark:border-slate-700 dark:bg-slate-900/60">
                <nav className="-mb-px flex space-x-8 overflow-x-auto overflow-y-hidden" aria-label="Tabs">
                {tabs.map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setSelectedTab(tab.value as "list" | "new")}
                    className={`whitespace-nowrap px-4 py-4 text-sm font-semibold transition-all duration-200
                    ${
                      selectedTab === tab.value
                        ? `${theme.active} shadow-sm`
                        : "border-transparent text-gray-700 hover:text-gray-700 dark:text-slate-300 dark:hover:text-slate-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                </nav>
              </div>
              <div className="bg-white p-6 dark:bg-slate-800">
                {selectedTab === "list" && <PharmaciesList />}
                {selectedTab === "new" && <NewPharmacy />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};
