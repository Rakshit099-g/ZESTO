import express from "express"
import dotenv from "dotenv"
import connectDB from "./config/db.js";
import cors from "cors"
import riderRoutes from "./routes/rider.js"
import cookieParser from "cookie-parser";
import { connectRabbitMQ } from "./config/rabbitmq.js";
dotenv.config()
await connectRabbitMQ()

const app = express()
app.use(express.json())
app.use(cookieParser());

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
}))

app.use("/api/rider", riderRoutes)



app.listen(process.env.PORT,()=>{
    console.log(`Rider service is running on port ${process.env.PORT}`)
    connectDB()
})
