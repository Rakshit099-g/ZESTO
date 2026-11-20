
import { useEffect, useState } from "react";
import { useAppData } from "../Context/AppContext";
import { restaurantApi, utilsApi } from "../services/api";
import type { IAddress, IRestaurant } from "../types";
import { CgShoppingCart } from "react-icons/cg";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

const Checkout = () => {
  const { cart, subTotal,fetchCart } = useAppData();

  const [loadingAddress, setLoadingAddress] = useState(true);
  const [address, setAddress] = useState<IAddress[]>([]);
  const [loadingRazorpay, setLoadingRazorpay] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [creatingOrder, setCreatingOrder] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    const fetchAddresses = async () => {
      if (!cart || cart.length === 0) {
        setLoadingAddress(false);
        return;
      }

      try {
        const { data } = await restaurantApi.get("/api/address/all");
        console.log(data)
        setAddress(data || []);
      } catch (error: any) {
        console.log(error);
        toast.error("Failed to fetch addresses");
      } finally {
        setLoadingAddress(false);
      }
    };

    fetchAddresses();
  }, [cart]);

  if (!cart || cart.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <div className="mb-6 flex h-28 w-28 items-center justify-center rounded-full bg-gray-100">
          <CgShoppingCart className="h-12 w-12 text-gray-400" />
        </div>

        <h2 className="mb-2 text-2xl font-semibold text-gray-900">
          Your cart is empty
        </h2>

        <p className="mb-8 max-w-sm text-gray-500">
          Looks like you haven't added anything yet. Browse our catalog and find
          something you'll love.
        </p>

        <Link
          to="/"
          className="rounded-lg bg-gray-900 px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-gray-800"
        >
          Continue shopping
        </Link>
      </div>
    );
  }

  const restaurant = cart[0].restaurantId as IRestaurant;

  const deliveryFee = subTotal < 250 ? 49 : 0;
  const platformFee = 7;
  const grandTotal = deliveryFee + platformFee + subTotal;

  const createOrder = async (paymentMethod: "razorpay" | "stripe") => {
    if (!selectedAddressId) {
      toast.error("Please select a delivery address");
      return null;
    }

    try {
      setCreatingOrder(true);

      const { data } = await restaurantApi.post("/api/order/new", {
        paymentMethod,
        addressId: selectedAddressId,
      });

      return data;
    } catch (error: any) {
      const errorMessage =
        error.response?.data?.message || "Failed to create order";

      toast.error(errorMessage);
      return null;
    } finally {
      setCreatingOrder(false);
    }
  };

  const payWithRazorpay = async () => {
    try {
      setLoadingRazorpay(true);

      const order = await createOrder("razorpay");

      // Stop if order creation failed
      if (!order) return;

      const { orderId, amount } = order;

      const { data } = await utilsApi.post("/api/payment/create", {
        orderId,
      });

      const { razorpayOrderId, key } = data;

      const options = {
        key,
        amount,
        currency: "INR",
        name: "Zesto",
        description: "Quick delivery application",
        order_id: razorpayOrderId,

        handler: async (response: any) => {
          try {
            await utilsApi.post("/api/payment/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              orderId,
            });

            toast.success("Payment successful 🎉");
            fetchCart()

            navigate("/paymentsuccess/" + response.razorpay_payment_id);
          } catch (error: any) {
            console.log(error);
            toast.error("Failed to verify payment");
          }
        },

        theme: {
          color: "#F43F5E",
        },
      };

      const razorpay = new (window as any).Razorpay(options);

      razorpay.on("payment.failed", () => {
        toast.error("Payment failed. Please try again.");
      });

      razorpay.open();
    } catch (error: any) {
      console.log(error);
      toast.error("Payment failed. Please refresh the page.");
    } finally {
      setLoadingRazorpay(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <h1 className="text-2xl font-bold">Checkout</h1>

      <div className="rounded-xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-semibold">{restaurant.name}</h2>
        <p className="text-sm text-gray-500">
          {restaurant.autoLocation?.formattedAddress}
        </p>
      </div>

      <div className="space-y-3 rounded-xl bg-white p-4 shadow-sm">
        <h3 className="font-semibold">Delivery Address</h3>

        {loadingAddress ? (
          <p>Loading addresses...</p>
        ) : address.length === 0 ? (
          <p className="text-sm text-gray-500">
            No address found.{" "}
            <Link to="/address" className="text-blue-600">
              Add address
            </Link>
          </p>
        ) : (
          address.map((add) => (
            <label
              key={add._id}
              className={`flex cursor-pointer gap-3 rounded-lg border p-3 ${
                selectedAddressId === add._id
                  ? "border-rose-500 bg-rose-50"
                  : "hover:bg-gray-50"
              }`}
            >
              <input
                type="radio"
                name="deliveryAddress"
                value={add._id}
                checked={selectedAddressId === add._id}
                onChange={() => setSelectedAddressId(add._id)}
              />

              <div>
                <p className="text-sm font-medium">
                  {add.formattedAddress}
                </p>
                <p className="text-xs text-gray-500">{add.mobile}</p>
              </div>
            </label>
          ))
        )}
      </div>

      <div className="rounded-xl bg-white p-4 shadow-sm">
        <h3 className="mb-3 font-semibold">Order Summary</h3>

        <div className="flex justify-between text-sm">
          <span>Subtotal</span>
          <span>₹{subTotal}</span>
        </div>

        <div className="mt-2 flex justify-between text-sm">
          <span>Delivery Fee</span>
          <span>{deliveryFee === 0 ? "Free" : `₹${deliveryFee}`}</span>
        </div>

        <div className="mt-2 flex justify-between text-sm">
          <span>Platform Fee</span>
          <span>₹{platformFee}</span>
        </div>

        <div className="mt-3 flex justify-between border-t pt-3 font-semibold">
          <span>Grand Total</span>
          <span>₹{grandTotal}</span>
        </div>
      </div>

      <button
        disabled={!selectedAddressId || loadingRazorpay || creatingOrder || loadingAddress}
        onClick={payWithRazorpay}
        className="w-full rounded-lg bg-rose-500 py-3 font-semibold text-white disabled:opacity-50"
      >
        {loadingRazorpay || creatingOrder
          ? "Processing..."
          : "Pay with Razorpay"}
      </button>
    </div>
  );
};

export default Checkout;
