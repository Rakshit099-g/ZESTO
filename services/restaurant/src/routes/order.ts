import express from "express"
import { createOrder, fetchOrderforPayment, fetchRestaurantOrder, fetchSingleOrder, getMyOrders, updateOrderStatus } from "../controllers/order.js"
import { isAuth, isSeller } from "../middleware/isAuth.js"
const router = express.Router()

router.post("/new",isAuth,createOrder)
router.get("/payment/:id",fetchOrderforPayment)
router.get("/my",isAuth,getMyOrders)

router.get("/restaurant/:restaurantId",isAuth,isSeller,fetchRestaurantOrder)
router.get("/:orderId",isAuth,fetchSingleOrder)
router.put("/:orderId",isAuth,isSeller,updateOrderStatus)



export default router