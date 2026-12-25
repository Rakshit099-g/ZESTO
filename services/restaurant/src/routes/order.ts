import express from "express"
import { assignRiderToOrder, createOrder, fetchOrderforPayment, fetchRestaurantOrder, fetchSingleOrder, getCurrentOrderForRder, getMyOrders, updateOrderStatus, updateOrderStatusRider } from "../controllers/order.js"
import { isAuth, isSeller } from "../middleware/isAuth.js"
const router = express.Router()

router.post("/new",isAuth,createOrder)
router.get("/payment/:id",fetchOrderforPayment)
router.get("/my",isAuth,getMyOrders)

router.get("/restaurant/:restaurantId",isAuth,isSeller,fetchRestaurantOrder)
router.get("/:orderId",isAuth,fetchSingleOrder)
router.put("/:orderId",isAuth,isSeller,updateOrderStatus)

router.put("/assign/rider",assignRiderToOrder)
router.get("/current/rider",getCurrentOrderForRder)
router.put("/update/status/rider",updateOrderStatusRider)

export default router