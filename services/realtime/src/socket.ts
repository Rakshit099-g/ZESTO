import { Server } from "socket.io"
import http from "http"
import {parseCookie} from "cookie"
import jwt from "jsonwebtoken"
import axios from "axios"

export let io: Server

export const initSocket = (server: http.Server) => {
    io = new Server(server, {
        cors: {
            origin: process.env.CLIENT_URL || "http://localhost:5173",
            credentials: true
        }
    })

    //1. Socket Authentication
    io.use((socket, next) => {
        // Implement your authentication logic here
        try {
            const cookieHeader = socket.handshake.headers.cookie
            if (!cookieHeader) {
                return next(new Error("Authentication error"))
            }
            const cookie = parseCookie(cookieHeader)
            const accessToken = cookie.accessToken
            if(!accessToken){
                console.log("accessToken not found in cookies")
                return next(new Error("Authentication error"))
            }
            const decoded = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET!) as any
            console.log(decoded)
            if(!decoded?.userId){
                console.log("Invalid user ID")
                return next(new Error("Authentication error"))
            }

            socket.data.userId=decoded.userId
            next()
            
        } catch (error) {
            console.log("Error occurred during authentication")
            return next(new Error("Authentication error"))
        }        
    })

    //2. Connection Event
    io.on("connection", (socket) => {
        const userId = socket.data.userId
        //join personal room
        socket.join(`user:${userId}`)
        //join restaurant room 
        socket.on("restaurant:join",async()=>{
            try{
                const {data} = await axios.get(`${process.env.RESTAURANT_SERVICE}/api/restaurant/internal/${userId}`,{
                    headers:{
                        "x-internal-key":process.env.INTERNAL_SERVICE_KEY
                    }
                })
                socket.join(`restaurant:${data.restaurantId}`)
                console.log("Rooms",[...socket.rooms])
            }catch{
                console.log("restaurant:join failed for",userId)
            }
        })
        console.log(`User connected: ${userId}`)
        
        socket.on("disconnect", () => {
            console.log(`User disconnected: ${userId}`)
        })
    })
    return io
}

export const getIo = ()=>{
    if(!io){
        throw new Error("Socket.io instance not initialized")
    }
    return io
}