import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import { userAPI } from "../../api/userAPI";
import { Modal } from "../../components/ui/Modal";
import { pharmacyAPI } from "../../api/pharmacyAPI";
import type { Pharmacy } from "../../types/pharmacy";
import { useLanguage } from "../../context/LanguageContext";
import {Button} from "../../components/ui/Button";
import { apiErrorMessage } from "../../utils/apiErrorMessage";

export const NewUser: React.FC = () => {
  const { user: currentUser, setUser } = useAuth();
  const { t } = useLanguage();
  const activeUsersCount = currentUser?.activeUsersCount ?? 0;
  const maxUsers = currentUser?.maxUsers ?? 0;
  const isUserLimitReached = currentUser?.role_id === 2 && activeUsersCount >= maxUsers;
  // const { uploadFile, uploading, error } = useSupabaseUpload({
  //   bucketName: "avatars",
  // });

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    mobile: "",
    avatar: "",
    password: "",
    confirmPassword: "",
    roleId: 2,
    instance_name: "",
  });

  const [pharmacies, setPharamacies] = useState<Pharmacy[]>([]);
  const [pharmacyId, setPharmacyId] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [showSuccessModal, setShowSuccessModal] = useState(false);

  useEffect(() => {
    const getPharmaciesAsync = async () => {
      const pharmacies = await pharmacyAPI.getPharmacies();
      setPharamacies(pharmacies);
    };
    if (currentUser?.role_id.toString() === "1") {
      getPharmaciesAsync();
    }
  }, [currentUser?.role_id]);

  // const handleAvatarChange = async (
  //   event: React.ChangeEvent<HTMLInputElement>,
  // ) => {
  //   if (event.target.files) {
  //     const file = event.target.files[0];
  //     if (!file) return;
  //     const publicUrl = await uploadFile(file);
  //     if (publicUrl) {
  //       setFormData((prev) => ({
  //         ...prev,
  //         avatar: publicUrl,
  //       }));
  //     }
  //   }
  // };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    try {
      e.preventDefault();
      if (isUserLimitReached) {
        setMessage(maxUsers > 0 ? t("users.userLimitReached") : t("users.noActiveSubscription"));
        return;
      }
      const newErrors: Record<string, string> = {};
      if (!formData.firstName.trim())
        newErrors.firstName = t("users.requiredFirstName");
      // if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required';
      if (!formData.mobile.trim()) newErrors.mobile = t("users.requiredMobile");
      if (formData.mobile.length != 12)
        newErrors.mobile = t("users.invalidMobile");
      if (!formData.password) newErrors.password = t("users.requiredPassword");
      if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = t("users.passwordMismatch");
      }

      setErrors(newErrors);

      if (Object.keys(newErrors).length === 0) {
        console.log("Form submitted:", formData);
        // TODO: API call to register user
        const createdUser = await userAPI.register({
          mobile: formData.mobile,
          password: formData.password,
          username: formData.firstName,
          avatar: formData.avatar,
          role_id: formData.roleId,
          pharmacy_id:
            currentUser?.role_id.toString() === "1"
              ? pharmacyId
              : currentUser?.pharmacy_id || 0,
          instance_name: formData.instance_name + "_" + formData.mobile,
        });
        if (
          currentUser?.role_id === 2 &&
          typeof createdUser.activeUsersCount === "number" &&
          typeof createdUser.maxUsers === "number"
        ) {
          setUser({
            ...currentUser,
            activeUsersCount: createdUser.activeUsersCount,
            maxUsers: createdUser.maxUsers,
          });
        }
        setMessage(t("users.success"));
        setShowSuccessModal(true);
        setFormData({
          firstName: "",
          lastName: "",
          mobile: "",
          avatar: "",
          password: "",
          confirmPassword: "",
          roleId: 2,
          instance_name: "",
        });
      }
    } catch (err) {
      setMessage(apiErrorMessage(err, t("users.failedUpdate")));
    }
  };

  return (
    <div className="mx-auto max-w-lg rounded-3xl border border-gray-200 bg-white p-6 text-gray-900 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
      <h2 className="mb-6 text-2xl font-bold text-gray-900 dark:text-slate-100">{t("users.registerTitle")}</h2>
      {isUserLimitReached && (
        <p role="status" className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
          {maxUsers > 0 ? t("users.userLimitReached") : t("users.noActiveSubscription")}
          {" "}({t("users.activeUsersCount")}: {activeUsersCount}/{maxUsers})
        </p>
      )}
      {message && !showSuccessModal && (
        <p role="alert" className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">
          {message}
        </p>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        {currentUser?.role_id.toString() === "1" ? (
          <div>
            <label className="after:content-['*'] after:m-0.5 after:text-red-500 mb-1 block text-sm font-medium text-gray-700 dark:text-slate-200">
              {t("users.pharmacy")}
            </label>
            <select
              name="pharmacyId"
              value={pharmacyId}
              onChange={(e) => setPharmacyId(Number(e.target.value))}
              className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value={0}>{t("users.selectPharmacy")}</option>
              {pharmacies?.map((pharmacy) => (
                <option key={pharmacy.id} value={pharmacy.id}>
                  {pharmacy.pharmacy_name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <label className="after:content-['*'] after:m-0.5 after:text-red-500 mb-1 block text-sm font-medium text-gray-700 dark:text-slate-200">
            {t("users.firstName")}
          </label>
          <input
            type="text"
            name="firstName"
            value={formData.firstName}
            onChange={handleChange}
            className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {errors.firstName && (
            <p className="text-red-500 text-sm mt-1">{errors.firstName}</p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-200">
            {t("users.lastName")}
          </label>
          <input
            type="text"
            name="lastName"
            value={formData.lastName}
            onChange={handleChange}
            className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {errors.lastName && (
            <p className="text-red-500 text-sm mt-1">{errors.lastName}</p>
          )}
        </div>

        <div>
          <label className="after:content-['*'] after:m-0.5 after:text-red-700 mb-1 block text-sm font-medium text-gray-700 dark:text-slate-200">
            {t("users.mobile")}
          </label>
          <input
            type="number"
            name="mobile"
            value={formData.mobile}
            onChange={handleChange}
            className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {errors.mobile && (
            <p className="text-red-500 text-sm mt-1">{errors.mobile}</p>
          )}
        </div>

        {/* <div>
          <label className="block text-sm font-medium mb-1">
            {t("users.avatar")}
          </label>
          <input
            type="file"
            onChange={handleAvatarChange}
            disabled={uploading}
          />
          {uploading && <p>{t("common.uploading")}</p>}
          {error && <p style={{ color: "red" }}>{error}</p>}
        </div> */}

        <div>
          <label className="after:content-['*'] after:m-0.5 after:text-red-700 mb-1 block text-sm font-medium text-gray-700 dark:text-slate-200">
            {t("users.password")}
          </label>
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {errors.password && (
            <p className="text-red-500 text-sm mt-1">{errors.password}</p>
          )}
        </div>

        <div>
          <label className="after:content-['*'] after:m-0.5 after:text-red-700 mb-1 block text-sm font-medium text-gray-700 dark:text-slate-200">
            {t("users.confirmPassword")}
          </label>
          <input
            type="password"
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleChange}
            className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          {errors.confirmPassword && (
            <p className="text-red-500 text-sm mt-1">
              {errors.confirmPassword}
            </p>
          )}
        </div>

        <div>
          <label className="after:content-['*'] after:m-0.5 after:text-red-700 mb-1 block text-sm font-medium text-gray-700 dark:text-slate-200">
            {t("users.role")}
          </label>
          <select
            name="roleId"
            value={formData.roleId}
            onChange={handleChange}
            className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-gray-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value={2}>{t("users.owner")}</option>
            <option value={3}>{t("users.pharmacist")}</option>
            <option value={4}>{t("users.delivery")}</option>
          </select>
        </div>
<div className="w-full">
<Button onClick={handleSubmit}>
 {t("users.registerButton")}
</Button>
</div>

        {/* <button
          type="submit"
          className="w-full sm:w-1/2 px-8 sm:px-auto py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:ring-4 focus:ring-blue-500/30 transition-all duration-200 shadow-sm"
        >
          {t("users.registerButton")}
        </button> */}
      </form>

      <Modal
        isOpen={showSuccessModal}
        title={message}
        onClose={() => {
          setShowSuccessModal(false);
          setMessage("");
        }}
        confirmText="OK"
        onConfirm={() => {
          setShowSuccessModal(false);
          setMessage("");
        }}
      >
        <p>{message}</p>
      </Modal>
    </div>
  );
};
