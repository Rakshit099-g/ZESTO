import axios from "axios";
import Cart from "../models/Cart.js";
import Order from "../models/Order.js";
import { getChannel } from "./rabbitmq.js";
import mongoose from "mongoose"
export const startPaymentConsumer = async () => {
  const channel = getChannel();

  channel.consume(process.env.PAYMENT_QUEUE!, async (msg) => {
    if (!msg) return;

    try {
      const event = JSON.parse(msg.content.toString());

      if (event.type !== "PAYMENT_SUCCESS") {
        channel.ack(msg);
        return;
      }

      const { orderId } = event.data;

      const order = await Order.findOneAndUpdate(
        {
          _id: orderId,
          paymentStatus: { $ne: "paid" },
        },
        {
          $set: {
            paymentStatus: "paid",
            status: "placed",
          },
          $unset: {
            expiresAt: 1,
          },
        },
        { new: true },
      );

      if (!order) {
        channel.ack(msg);
        return;
      }
      //converting string ID to monog db objectId
      const userObjectId = new mongoose.Types.ObjectId(order.userId)

      if(order){
        
        await Cart.deleteMany({
          userId:userObjectId,
          itemId: { $in: order.items.map((item) => new mongoose.Types.ObjectId(item.itemId)) },
        })
      }

      console.log("✅ Order placed", order._id);

      //socket Work
      // Emit order placed event via WebSocket
      await axios.post(`${process.env.REALTIME_SERVICE}/api/v1/internal/emit`, {
        event: "order:new",
        room: `restaurant:${order.restaurantId}`,
        payload: {
            orderId: order._id,
        }
    }, {
        headers: {
            "x-internal-key": process.env.INTERNAL_SERVICE_KEY
        }
    })
      channel.ack(msg); // success: remove from the queue
    } catch (error) {
      console.error("Payment consumer error:", error);
     channel.nack(msg, false, true); // requeue so it can be retried
    }
  });
};