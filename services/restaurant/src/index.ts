import dotenv from "dotenv"
dotenv.config()
import express from 'express'

import connectDB from './config/db.js';

import restaurantRoutes from './routes/restaurant.js'
import itemRoutes from './routes/menuItem.js'
import cartRoutes from './routes/cart.js'
import addressRoutes from './routes/address.js'
import orderRoutes from './routes/order.js'
import cors from "cors"
import cookieParser from 'cookie-parser'
import { connectRabbitMQ } from "./config/rabbitmq.js";
import { startPaymentConsumer } from "./config/payment.consumer.js";

await connectRabbitMQ()
startPaymentConsumer()
const app = express()
const PORT = process.env.PORT || 5001
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(cookieParser())
app.use(express.json())
app.use("/api/restaurant", restaurantRoutes);
app.use("/api/item", itemRoutes)
app.use("/api/cart", cartRoutes)
app.use("/api/address", addressRoutes)
app.use("/api/order", orderRoutes)
const start = async () => {
  await connectDB();
  app.listen(PORT, () => console.log(`Restaurant service is running on port ${PORT}`));
};
start();