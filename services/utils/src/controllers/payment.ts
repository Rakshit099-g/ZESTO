import { Request, Response } from "express";
import axios from "axios";
import { razorpayInstance } from "../config/razorpay.js";
import { verifyRazorpay } from "../config/verifyRazorpay.js";
import { publishPaymentSuccess } from "../config/payment.producer.js";

export const createRazorpayOrder = async (req: Request, res: Response) => {
  try {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({ message: "orderId is required" });
    }

    // internal API: amount hamesha backend/DB se lo, frontend se nahi
    const { data } = await axios.get(
      `${process.env.RESTAURANT_SERVICE}/api/order/payment/${orderId}`,
      {
        headers: {
          "x-internal-key": process.env.INTERNAL_SERVICE_KEY,
        },
      },
    );

    const anountInPaise = Math.round(data.amount * 100); // rupees -> paise
    const razorpayOrder = await razorpayInstance.orders.create({
      amount: anountInPaise, // rupees -> paise (integer)
      currency: "INR",
      receipt: orderId, // internal orderId ko Razorpay order se link karta hai
    });

    return res.json({
      razorpayOrderId: razorpayOrder.id,
      razorpayAmount: razorpayOrder.amount,
      razorpayCurrency: razorpayOrder.currency,
      key: process.env.RAZORPAY_KEY_ID, // sirf public Key ID
    });
  } catch (error: any) {
    console.error("Razorpay Order Error:", error.message);

    // internal detail frontend ko mat bhejo
    res.status(500).json({
      message: "Failed to create Razorpay order",
    });
  }
};

export const verifyRazorpayPayment = async (req: Request, res: Response) => {
  try {
    const {razorpay_order_id,razorpay_payment_id,razorpay_signature,orderId} = req.body;

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !orderId
    ) {
      return res.status(400).json({ message: "Missing payment details" });
    }

    // 1. Signature asli hai ya nahi
    const isValid = verifyRazorpay(razorpay_order_id,razorpay_payment_id,razorpay_signature);

    if (!isValid) {
      return res.status(400).json({ message: "Payment verification failed" });
    }

    // 2. Verified Razorpay order ko internal orderId se bind kar rhe hai,
    //    taaki koi sasta payment karke mehenga order PAID na kara le
    const rpOrder = await razorpayInstance.orders.fetch(razorpay_order_id);

    if (rpOrder.receipt !== orderId) {
      return res.status(400).json({ message: "Order mismatch" });
    }

    // 3. Baaki services ko batao
    await publishPaymentSuccess({
      orderId,
      paymentId: razorpay_payment_id,
      provider: "razorpay",
    });

    res.json({ message: "Payment verified successfully" });
  } catch (error: any) {
    console.error("Razorpay Verify Error:", error.message);

    res.status(500).json({ message: "Payment verification failed" });
  }
};