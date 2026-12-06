import "dotenv/config"
import express from "express"
import cors from "cors"
import http from "http"
import { initSocket } from "./socket.js"
import internalRoute from "./routes/internal.js"

const app = express()
app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials:true
}))
app.use(express.json())

const server = http.createServer(app)
initSocket(server)

app.use("/api/v1/internal",internalRoute)
server.listen(process.env.PORT,()=>{
    console.log(`Realtime Service is running at port ${process.env.PORT}`)
})