import express, { urlencoded } from 'express'
import dotenv from "dotenv"
import { v2 as cloudinary } from 'cloudinary'
import cors from "cors"
import uploadRoutes from './routes/cloudinary.js'
import { connectRabbitMQ } from './config/rabbitmq.js'
import paymentRoutes from './routes/payment.js'
dotenv.config()

await connectRabbitMQ()

const app = express()

app.use(cors({
  origin:"http://localhost:5173",
  credentials:true
}))
app.use(express.json({limit:"50mb"}))
app.use(express.urlencoded({limit:"50mb",extended:true}))

const { CLOUD_NAME, CLOUD_API_KEY, CLOUD_API_SECRET } = process.env;

if (!CLOUD_NAME || !CLOUD_API_KEY || !CLOUD_API_SECRET) {
  throw new Error("Missing Cloudinary enviroment variables");
}

cloudinary.config({
  cloud_name: CLOUD_NAME,
  api_key: CLOUD_API_KEY,
  api_secret: CLOUD_API_SECRET,
});

app.use("/api",uploadRoutes)
app.use("/api/payment",paymentRoutes)

const PORT = process.env.PORT || 5002
app.listen(PORT,()=>{
    console.log(`Utils sevice is running on port ${PORT}`);
});