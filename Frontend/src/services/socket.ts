import {io} from "socket.io-client"

const realtimeService = import.meta.env.VITE_REALTIME_SERVICE

export const socket = io(realtimeService,{
    withCredentials:true,
    autoConnect:false,
    transports:["websocket"]
})