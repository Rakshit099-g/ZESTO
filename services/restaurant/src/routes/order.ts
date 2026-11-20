import express from "express"
import { createOrder, fetchOrderforPayment } from "../controllers/order.js"
import { isAuth } from "../middleware/isAuth.js"
const router = express.Router()

router.post("/new",isAuth,createOrder)
router.get("/payment/:id",fetchOrderforPayment)
export default router