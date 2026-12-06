import { createContext, useContext, useEffect, type ReactNode } from "react";
import { Socket } from "socket.io-client"
import { useAppData } from "./AppContext";
import { socket } from "../services/socket";


interface SocketContextType {
    socket: Socket
}
const value: SocketContextType = { socket };

export const SocketContext = createContext<SocketContextType>(value);

export const SocketContextProvider = ({ children }: { children: ReactNode })=>{
    const { isAuth } = useAppData()
    useEffect(() => {
    if (!isAuth) {
        socket.disconnect();
        return;
    }
    const handleConnect = () => {
        console.log("Socket connected", socket.id);
    };

    const handleDisconnect = () => {
        console.log("Socket disconnected", socket.id);
    };

    const handleConnectError = (error: Error) => {
        console.error("Socket connection error", error);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("hello",(m)=>console.log("Received hello event from server:",m))
    socket.connect();

    return () => {
        socket.off("connect", handleConnect);
        socket.off("disconnect", handleDisconnect);
        socket.off("connect_error", handleConnectError);

        socket.disconnect();
    };

}, [isAuth]);

    return (
        <SocketContext.Provider value={value}>
            { children }
        </SocketContext.Provider>
    );
};
export const useSocket = () => useContext(SocketContext);
