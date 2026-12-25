
import { useEffect, useState } from "react";
import { useAppData } from "../Context/AppContext";
import { authApi, riderApi } from "../services/api";
import toast from "react-hot-toast";

import {
  BiCheckCircle,
  BiIdCard,
  BiPhone,
  BiStore,
  BiUpload,
  BiUserCircle,
  BiErrorCircle,
  BiInfoCircle,
  BiRadioCircleMarked,
  BiPowerOff,
} from "react-icons/bi";

import { FiLogOut } from "react-icons/fi";
import { BsShieldCheck } from "react-icons/bs";
import Tooltip from "../ui/Tooltip";
import type { IOrder } from "../types";

interface IRider {
  _id: string;
  picture: string;
  phoneNumber: string;
  adharNumber: string;
  drivingLicenseNumber: string;
  isVerified: boolean;
  isAvailable: boolean;
}

const RiderDashboard = () => {
  const { user, setUser, setIsAuth } = useAppData();

  const [profile, setProfile] = useState<IRider | null>(null);
  const [loading, setLoading] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<IOrder | null>(null);

  const [phoneNumber, setPhoneNumber] = useState("");
  const [adharNumber, setAdharNumber] = useState("");
  const [drivingLicenseNumber, setDrivingLicenseNumber] = useState("");

  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Fetch rider profile
  const fetchProfile = async () => {
    try {
      setLoading(true);

      const { data } = await riderApi.get("/api/rider/myprofile");

      setProfile(data);

    } catch (err: any) {
      console.error("Fetch Profile Error:", err);

      setProfile(null);

      toast.error(
        err.response?.data?.message || "Unable to fetch rider profile"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "rider") {
      fetchProfile();
    }
  }, [user]);

  // Image preview
  useEffect(() => {
    if (!image) {
      setImagePreview(null);
      return;
    }

    const preview = URL.createObjectURL(image);
    setImagePreview(preview);

    return () => {
      URL.revokeObjectURL(preview);
    };
  }, [image]);

  // Logout
  const handleLogout = async () => {
    try {
      await authApi.post("/api/auth/logout");

      setUser(null);
      setIsAuth(false);

      toast.success("Logout Successfully");

    } catch (error) {
      console.error("Logout Error:", error);
      toast.error("Logout failed");
    }
  };

  // Toggle online/offline
  const toggleAvailability = () => {
    if (!profile || toggling) return;

    if (!navigator.geolocation) {
      toast.error("Location Access Required");
      return;
    }

    setToggling(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { data } = await riderApi.patch("/api/rider/toggle", {
            isAvailable: !profile.isAvailable,
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });

          toast.success(
            data?.message ||
              (profile.isAvailable
                ? "You are offline"
                : "You are online")
          );

          await fetchProfile();

        } catch (err: any) {
          console.error("Toggle Error:", err);

          toast.error(
            err.response?.data?.message ||
              "Unable to update availability"
          );
        } finally {
          setToggling(false);
        }
      },
      (error) => {
        console.error("Location Error:", error);

        toast.error(
          error.code === 1
            ? "Please allow location access"
            : "Unable to get your current location"
        );

        setToggling(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // Handle image selection
  const handleImageChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (file) {
      setImage(file);
    }
  };

  // Submit rider details
  const handleSubmit = () => {
    if (!phoneNumber.trim() || !adharNumber.trim() ||
        !drivingLicenseNumber.trim()) {
      toast.error("Please fill all rider details");
      return;
    }

    if (!image) {
      toast.error("Please upload your profile image");
      return;
    }

    if (!navigator.geolocation) {
      toast.error("Location Access Required");
      return;
    }

    setSubmitting(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const formData = new FormData();

          formData.append("file", image);
          formData.append("phoneNumber", phoneNumber);
          formData.append("adharNumber", adharNumber);
          formData.append("drivingLicenseNumber", drivingLicenseNumber);
          formData.append("latitude", String(pos.coords.latitude));
          formData.append("longitude", String(pos.coords.longitude));

          const { data } = await riderApi.post(
            "/api/rider/new",
            formData
          );

          toast.success(data?.message || "Rider profile created");

          setImage(null);
          setPhoneNumber("");
          setAdharNumber("");
          setDrivingLicenseNumber("");

          await fetchProfile();

        } catch (err: any) {
          console.error("Create Rider Error:", err);

          toast.error(
            err.response?.data?.message || "Unable to create rider profile"
          );
        } finally {
          setSubmitting(false);
        }
      },
      (error) => {
        console.error("Location Error:", error);

        toast.error(
          error.code === 1
            ? "Please allow location access"
            : "Unable to get your current location"
        );

        setSubmitting(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // Access check
  if (user?.role !== "rider") {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-gray-500 font-sans px-4 text-center">
        <BiUserCircle className="h-16 w-16 text-gray-300 mb-4" />

        <h2 className="text-xl font-bold text-gray-800">
          Access Denied
        </h2>

        <p className="text-sm mt-2">
          You are not registered as a rider on this account.
        </p>
      </div>
    );
  }

  // Loading
  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center font-sans">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-[#e23744]" />

        <p className="mt-4 text-sm font-medium text-gray-500 tracking-wide">
          Loading Dashboard...
        </p>
      </div>
    );
  }

  // No rider profile: registration form
  if (!profile) {
    return (
      <div className="min-h-screen bg-gray-50 px-4 py-12 font-sans flex items-center justify-center">
        <div className="w-full max-w-xl rounded-2xl bg-white p-8 shadow-xl shadow-gray-200/50 border border-gray-100">

          <div className="mb-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e23744]/10 mb-4">
              <BiStore className="h-7 w-7 text-[#e23744]" />
            </div>

            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              Add Your Rider Details
            </h1>

            <p className="text-sm text-gray-500 mt-2">
              Enter your rider details to get listed on the platform.
            </p>
          </div>

          <div className="space-y-5">

            {/* Aadhar Number */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Aadhar Number
              </label>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <BiUserCircle className="h-5 w-5 text-gray-400" />
                </div>

                <input
                  type="text"
                  value={adharNumber}
                  placeholder="Aadhar Number"
                  maxLength={12}
                  className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-4 py-2.5 text-sm text-gray-900 transition-all duration-200 focus:border-[#e23744] focus:outline-none focus:ring-4 focus:ring-[#e23744]/10"
                  onChange={(e) => setAdharNumber(e.target.value)}
                />
              </div>
            </div>

            {/* Contact Number */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Contact Number
              </label>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <BiPhone className="h-5 w-5 text-gray-400" />
                </div>

                <input
                  type="tel"
                  value={phoneNumber}
                  placeholder="Contact Number"
                  maxLength={10}
                  className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-4 py-2.5 text-sm text-gray-900 transition-all duration-200 focus:border-[#e23744] focus:outline-none focus:ring-4 focus:ring-[#e23744]/10"
                  onChange={(e) =>
                    setPhoneNumber(e.target.value.replace(/\D/g, ""))
                  }
                />
              </div>
            </div>

            {/* Driving License */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Driving License Number
              </label>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <BiIdCard className="h-5 w-5 text-gray-400" />
                </div>

                <input
                  type="text"
                  value={drivingLicenseNumber}
                  placeholder="Driving License Number"
                  className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-4 py-2.5 text-sm text-gray-900 transition-all duration-200 focus:border-[#e23744] focus:outline-none focus:ring-4 focus:ring-[#e23744]/10"
                  onChange={(e) =>
                    setDrivingLicenseNumber(e.target.value)
                  }
                />
              </div>
            </div>

            {/* Image Upload */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700">
                Cover Image
              </label>

              <label
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 transition-all duration-200 ${
                  image
                    ? "border-[#e23744] bg-[#e23744]/5"
                    : "border-gray-300 bg-gray-50 hover:bg-gray-100 hover:border-gray-400"
                }`}
              >
                {imagePreview ? (
                  <div className="flex flex-col items-center space-y-3 w-full">
                    <div className="relative h-32 w-full max-w-[200px] overflow-hidden rounded-lg border-2 border-[#e23744] shadow-sm">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 text-sm font-medium text-[#e23744]">
                      <BiCheckCircle className="h-4 w-4 shrink-0" />
                      <span className="truncate max-w-[200px]">
                        {image?.name}
                      </span>
                    </div>

                    <span className="text-xs text-gray-500">
                      Click to change photo
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center space-y-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm">
                      <BiUpload className="h-5 w-5 text-[#e23744]" />
                    </div>

                    <div className="text-center">
                      <p className="text-sm font-medium text-gray-700">
                        Click to upload image
                      </p>

                      <p className="text-xs text-gray-500 mt-1">
                        High-quality JPG or PNG recommended
                      </p>
                    </div>
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageChange}
                />
              </label>
            </div>

            {/* Submit */}
            <button
              className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#e23744] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#e23744]/30 transition-all duration-200 hover:bg-[#c9313d] ${
                submitting ? "cursor-not-allowed opacity-70" : ""
              }`}
              disabled={submitting}
              onClick={handleSubmit}
            >
              {submitting ? "Saving..." : "Add Rider"}
            </button>

          </div>
        </div>
      </div>
    );
  }

  // Rider Dashboard
  return (
    <div className="min-h-screen bg-gray-50 font-sans flex flex-col">

      {/* Header */}
      <header className="sticky top-0 z-40 w-full bg-white border-b border-gray-200 shadow-sm">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">

          <div className="flex items-baseline gap-3">
            <h1 className="text-3xl font-black tracking-tighter text-[#e23744]">
              Zesto.
            </h1>

            <span className="hidden rounded-md bg-gray-100 px-2.5 py-1 text-xs font-bold text-gray-600 uppercase tracking-wider sm:block">
              Rider Dashboard
            </span>
          </div>

          <div className="flex items-center gap-3">

            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-gray-900 leading-none">
                {user?.name}
              </p>

              <p className="text-xs text-gray-500 mt-1">
                Status: {profile.isAvailable ? "Online" : "Offline"}
              </p>
            </div>

            <Tooltip text="Sign Out" position="bottom">
              <button
                onClick={handleLogout}
                className="rounded-full p-2 text-gray-400 hover:bg-gray-100 hover:text-[#e23744] transition-colors"
              >
                <FiLogOut className="h-5 w-5" />
              </button>
            </Tooltip>

            <Tooltip
              text={user?.email || "admin@zesto.com"}
              position="bottom"
            >
              <div className="relative h-10 w-10 rounded-full border-2 border-gray-200 shadow-sm bg-gray-100">
                <img
                  src={user?.image}
                  alt="profile"
                  className="h-full w-full rounded-full object-cover"
                />

                <span
                  className={`absolute bottom-0 right-0 block h-3 w-3 rounded-full border-2 border-white ${
                    profile.isAvailable ? "bg-green-500" : "bg-gray-400"
                  }`}
                />
              </div>
            </Tooltip>

          </div>
        </div>
      </header>

      {/* Main */}
      <div className="flex-1 w-full px-4 py-8 md:py-10">
        <div className="mx-auto w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8">

          {/* Profile Card */}
          <div className="md:col-span-5 lg:col-span-4 space-y-6">

            <div className="overflow-hidden rounded-xl bg-white shadow-xl shadow-gray-200/50 border border-gray-100">

              {/* Banner */}
              <div
                className={`h-32 w-full transition-colors duration-500 ${
                  profile.isAvailable
                    ? "bg-gradient-to-r from-[#e23744] to-[#ff6b76]"
                    : "bg-gradient-to-r from-gray-700 to-gray-900"
                }`}
              />

              <div className="px-6 pb-8">

                {/* Rider Image */}
                <div className="relative -mt-16 flex justify-center mb-4">
                  <div className="relative">
                    <img
                      src={profile.picture}
                      alt={`${user?.name}'s picture`}
                      className="h-32 w-32 rounded-full border-4 border-white bg-white object-cover shadow-lg"
                    />

                    <span
                      className={`absolute bottom-2 right-2 h-5 w-5 rounded-full border-4 border-white ${
                        profile.isAvailable
                          ? "bg-green-500"
                          : "bg-gray-400"
                      }`}
                    />
                  </div>
                </div>

                {/* Rider Details */}
                <div className="text-center mb-6">
                  <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
                    {user?.name}
                  </h2>

                  <p className="text-sm font-medium text-gray-500 mt-1">
                    {profile.phoneNumber}
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 mt-4">

                    {/* Verification */}
                    <span
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                        profile.isVerified
                          ? "bg-blue-50 text-blue-700 ring-1 ring-blue-600/20"
                          : "bg-amber-50 text-amber-700 ring-1 ring-amber-600/20"
                      }`}
                    >
                      {profile.isVerified ? (
                        <BsShieldCheck className="h-4 w-4" />
                      ) : (
                        <BiErrorCircle className="h-4 w-4" />
                      )}

                      {profile.isVerified ? "Verified" : "Pending Review"}
                    </span>

                    {/* Availability */}
                    <span
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                        profile.isAvailable
                          ? "bg-green-50 text-green-700 ring-1 ring-green-600/20"
                          : "bg-gray-100 text-gray-600 ring-1 ring-gray-500/20"
                      }`}
                    >
                      <BiRadioCircleMarked
                        className={`h-4 w-4 ${
                          profile.isAvailable ? "animate-pulse" : ""
                        }`}
                      />

                      {profile.isAvailable ? "Online" : "Offline"}
                    </span>

                  </div>
                </div>

                {/* Hotspot Info */}
                <div className="mb-6 rounded-lg bg-blue-50 p-4 border border-blue-100">
                  <div className="flex gap-3">
                    <BiInfoCircle className="h-6 w-6 shrink-0 text-blue-500 mt-0.5" />

                    <p className="text-sm text-blue-800 leading-relaxed">
                      <span className="font-semibold block mb-0.5">
                        Hotspot Status
                      </span>

                      Stay within a <strong className="font-bold">500m radius</strong> of restaurants to receive requests.
                    </p>
                  </div>
                </div>

                {/* Availability Button */}
                {!profile.isVerified ? (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 py-4 px-4 text-center">
                    <p className="text-sm font-medium text-amber-700">
                      Profile under review. Check back later.
                    </p>
                  </div>
                ) : currentOrder ? (
                  <div className="rounded-lg bg-indigo-50 border border-indigo-200 py-4 px-4 text-center shadow-inner">
                    <p className="text-sm font-semibold text-indigo-700 flex items-center justify-center gap-2">
                      <BiInfoCircle className="h-5 w-5" />
                      Complete active order to change status.
                    </p>
                  </div>
                ) : (
                  <button
                    className={`flex w-full items-center justify-center gap-2 rounded-lg py-4 text-base font-bold text-white shadow-lg transition-all duration-200 focus:outline-none focus:ring-4 active:scale-[0.98] ${
                      toggling
                        ? "bg-gray-400 cursor-not-allowed shadow-none"
                        : profile.isAvailable
                        ? "bg-gray-800 hover:bg-gray-900 hover:shadow-gray-900/30"
                        : "bg-[#e23744] hover:bg-[#c9313d] hover:shadow-[#e23744]/40"
                    }`}
                    onClick={toggleAvailability}
                    disabled={toggling}
                  >
                    {toggling ? (
                      "Updating..."
                    ) : profile.isAvailable ? (
                      <>
                        <BiPowerOff className="h-6 w-6" />
                        Go Offline
                      </>
                    ) : (
                      <>
                        <BiRadioCircleMarked className="h-6 w-6" />
                        Go Online
                      </>
                    )}
                  </button>
                )}

              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default RiderDashboard;