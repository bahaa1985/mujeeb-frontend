import React, { useState } from "react";
import { PageWrapper } from "../components/layout/PageWrapper";
import { NewUser } from "../features/users/NewUser";
import {useAuth} from "../context/AuthContext";
import { UsersList } from "../features/users/UsersList";
import { useLanguage } from "../context/LanguageContext";
import {getRoleTheme} from "../utils/theme";

export const UsersPage: React.FC = () => {
  const { t } = useLanguage();
  const user = useAuth().user;
  const activeUsersCount = user?.activeUsersCount ?? 0;
  const maxUsers = user?.maxUsers ?? 0;
  const isUserLimitReached = user?.role_id === 2 && activeUsersCount >= maxUsers;
  const tabs = [
    { label: t("users.listTab"), value: "list" },
    { label: t("users.newTab"), value: "new" },
  ];
  const theme = getRoleTheme(user?.role_id);
  const [selectedTab, setSelectedTab] = useState<"list" | "new">("list");

  return (
    <PageWrapper>
      <div className="max-w-7xl mx-auto space-y-6 rounded-3xl bg-gray-50 p-6 text-gray-700 dark:bg-slate-900 dark:text-slate-100">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-gray-700 dark:text-slate-100">
              {t("users.title")}
            </h1>
            <p className="mt-1 text-lg text-gray-700 dark:text-slate-300">{t("users.subtitle")}</p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white text-gray-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
          {isUserLimitReached && (
            <p role="status" className="border-b border-amber-200 bg-amber-50 px-6 py-3 text-sm font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-900/20 dark:text-amber-200">
              {maxUsers > 0 ? t("users.userLimitReached") : t("users.noActiveSubscription")}
              {" "}({t("users.activeUsersCount")}: {activeUsersCount}/{maxUsers})
            </p>
          )}
          <div className="border-b border-gray-200 bg-gray-100 px-6 dark:border-slate-700 dark:bg-slate-900/60">
            <nav className="-mb-px flex space-x-8" aria-label="Tabs">
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => setSelectedTab(tab.value as "list" | "new")}
                  disabled={tab.value === "new" && isUserLimitReached}
                  aria-disabled={tab.value === "new" && isUserLimitReached}
                  className={`
                    whitespace-nowrap py-4 px-4  font-semibold text-sm transition-all duration-200
                    ${
                      selectedTab === tab.value
                        ? `${theme.active} shadow-sm`
                        : "border-transparent text-gray-700 hover:text-gray-700 dark:text-slate-300 dark:hover:text-slate-100"
                    }
                    ${tab.value === "new" && isUserLimitReached ? "cursor-not-allowed opacity-50" : ""}
                  `}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="bg-white p-6 dark:bg-slate-800">
            <div className="animate-in fade-in duration-500">
              {selectedTab === "list" && <UsersList />}
              {selectedTab === "new" && <NewUser />}
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
};

