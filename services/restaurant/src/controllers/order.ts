import axios from "axios";
import { AuthenticatedRequest } from "../middleware/isAuth.js";
import TryCatch from "../middleware/trycatch.js";
import Address from "../models/Address.js";
import Cart from "../models/Cart.js";
import { IMenuItem } from "../models/MenuItems.js";
import Order from "../models/Order.js";
import Restaurant, { IRestaurant } from "../models/Restaurant.js";
import { publishEvent } from "../config/order.publisher.js";

export const createOrder = TryCatch(async (req: AuthenticatedRequest, res) => {
    //stage 0:validate user
    const user = req.user;

    if (!user) {
        return res.status(401).json({
            message: "Unauthorized",
        });
    }

    const { paymentMethod, addressId } = req.body;

    if (!addressId) {
        return res.status(400).json({
            message: "Address is required",
        });
    }

    // Stage 1: Validate delivery address
    const address = await Address.findOne({
        _id: addressId,
        userId: user._id,
    });

    if (!address) {
        return res.status(404).json({
            message: "Address not found",
        });
    }

    // Stage 2: Fetch cart items
    const cartItems = await Cart.find({
        userId: user._id,
    })
        .populate<{ itemId: IMenuItem }>("itemId")
        .populate<{ restaurantId: IRestaurant }>("restaurantId");

    if (cartItems.length === 0) {
        return res.status(400).json({
            message: "Cart is empty",
        });
    }

    // Stage 3: Validate restaurant
    const firstCartItem = cartItems[0];

    if (!firstCartItem || !firstCartItem.restaurantId) {
        return res.status(400).json({
            message: "Invalid Cart data",
        });
    }

    const restaurantId = firstCartItem.restaurantId._id;

    const restaurant = await Restaurant.findById(restaurantId);

    if (!restaurant) {
        return res.status(404).json({
            message: "No restaurant with this id",
        });
    }

    if (!restaurant.isOpen) {
        return res.status(400).json({
            message: "Sorry this restaurant is closed for now",
        });
    }

    // Stage 4: Calculate distance using MongoDB $geoNear
    const addressCoords = address.location?.coordinates;

    if (
        !addressCoords ||
        addressCoords.length !== 2 ||
        !addressCoords.every(Number.isFinite)
    ) {
        return res.status(400).json({
            message: "Invalid delivery address coordinates",
        });
    }

    const restaurantWithDistance = await Restaurant.aggregate([
        {
            $geoNear: {
                near: {
                    type: "Point",
                    coordinates: addressCoords,
                },
                key: "autoLocation",
                distanceField: "distance",
                spherical: true,
                query: {
                    _id: restaurant._id,
                },
            },
        },
        {
            $project: {
                distance: 1,
                name: 1,
            },
        },
    ]);

    if (restaurantWithDistance.length === 0) {
        return res.status(400).json({
            message: "Unable to calculate delivery distance",
        });
    }

    const distance = Number(
        (restaurantWithDistance[0].distance / 1000).toFixed(2)
    );

    console.log(`${restaurant.name} at distance ${distance} km`);

    // Stage 5: Calculate order subtotal
    let subTotal = 0;

    const orderItems = cartItems.map((cart) => {
        const item = cart.itemId;

        if (!item) {
            throw new Error("Invalid Cart item");
        }

        const itemTotal = item.price * cart.quantity;
        subTotal += itemTotal;

        return {
            itemId: item._id.toString(),
            name: item.name,
            price: item.price,
            quantity: cart.quantity,
        };
    });

    const deliveryFee = subTotal < 250 ? 49 : 0;
    const platformFee = 7;
    const totalAmount = subTotal + deliveryFee + platformFee;

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    const [longitude, latitude] = addressCoords;

    const riderAmount = Math.ceil(distance) * 17;

    // Stage 6: Create order
    const order = await Order.create({
        userId: user._id.toString(),
        restaurantId: restaurantId.toString(),
        restaurantName: restaurant.name,
        riderId: null,
        distance,
        riderAmount,
        items: orderItems,
        subTotal,
        deliveryFee,
        platformFee,
        totalAmount,
        addressId: address._id.toString(),

        deliveryAddress: {
            formattedAddress: address.formattedAddress,
            mobile: address.mobile,
            latitude,
            longitude,
        },

        paymentMethod,
        paymentStatus: "pending",
        status: "placed",
        expiresAt,
    });

    res.json({
        message: "Order created successfully",
        orderId: order._id.toString(),
        amount: totalAmount,
    });
});

//internal api for getting amount and order details for payment srvice
export const fetchOrderforPayment = TryCatch(async (req, res) => {
    if (req.headers["x-internal-key"] !== process.env.INTERNAL_SERVICE_KEY) {
        return res.status(403).json({
            message: "Forbidden",
        });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
        return res.status(404).json({
            message: "Order not found",
        });
    }

    if (order.paymentStatus !== "pending") {
        return res.status(400).json({
            message: "Order already paid",
        });
    }

    res.json({
        orderId: order._id,
        amount: order.totalAmount,
        currency: "INR",
    });
});

export const fetchRestaurantOrder = TryCatch(async (req: AuthenticatedRequest, res) => {
    const user = req.user
    if (!user) {
        return res.status(401).json({
            message: "Unauthorised"
        })
    }
    const { restaurantId } = req.params
    if (!restaurantId) {
        return res.status(400).json({
            message: "RestaurantId is required"
        })
    }
    const limit = req.query.limit ? Number(req.query.limit) : 0

    const orders = await Order.find({ restaurantId, paymentStatus: "paid" }).sort({ createdAt: -1 }).limit(limit)

    res.json({
        success: true,
        count: orders.length,
        orders
    })
})

export const updateOrderStatus = TryCatch(async (req: AuthenticatedRequest, res) => {
    const user = req.user
    const { orderId } = req.params
    const { status } = req.body
    const ALLOWED_STATUS = ["accepted", "preparing", "ready_for_rider"]
    if (!user) {
        return res.status(401).json({
            message: "Unauthorised"
        })
    }
    if (!ALLOWED_STATUS.includes(status)) {
        return res.status(400).json({
            message: "Invalid status"
        })
    }

    const order = await Order.findById(orderId)
    if (!order) {
        return res.status(404).json({
            message: "Order not found"
        })
    }
    if (order.paymentStatus !== "paid") {
        return res.status(404).json({
            message: "order is not completed(Pay the amount)"
        })
    }

    const restaurantId = order.restaurantId
    const restaurant = await Restaurant.findById(restaurantId)
    if (!restaurant) {
        return res.status(404).json({
            message: "Restaurant not found"
        })
    }
    const isOwner = restaurant.ownerId.toString() === user._id.toString()
    if (!isOwner) {
        return res.status(403).json({
            message: "You are not authorised to perform this action"
        })
    }
    order.status = status
    await order.save()
    await axios.post(`${process.env.REALTIME_SERVICE}/api/v1/internal/emit`, {
        event: "order:update",
        room: `user:${order.userId}`,
        payload: {
            orderId: order._id,
            status: order.status
        }
    }, {
        headers: {
            "x-internal-key": process.env.INTERNAL_SERVICE_KEY
        }
    })

    //rider notification can be added here in future
    if(status === "ready_for_rider"){
        console.log("Publishing event order ready for rider")

        await publishEvent("ORDER_READY_FOR_RIDER",{
            orderId:order._id.toString(),
            restaurantId:restaurant._id.toString(),
            location:restaurant.autoLocation
        })
        console.log("Event published successfully")
    }
    return res.json({
        success: true,
        message: "Order status updated successfully"
    })
}
)

export const getMyOrders = TryCatch(async (req: AuthenticatedRequest, res) => {
    const user = req.user
    if (!user) {
        return res.status(401).json({
            message: "Unauthorised"
        })
    }
    const orders = await Order.find({ userId: user._id,paymentStatus: "paid" }).sort({ createdAt: -1 })
    res.json({
        orders
    })
})

export const fetchSingleOrder = TryCatch(async (req: AuthenticatedRequest, res) => {
    const user = req.user
    if (!user) {
        return res.status(401).json({
            message: "Unauthorised"
        })
    }
    const order = await Order.findById(req.params.orderId)
    if (!order) {
        return res.status(404).json({
            message: "Order not found"
        })
    }
    if(order.userId.toString() !== user._id.toString()){
        return res.status(403).json({
            message: "You are not authorised to view this order"
        })
    }
    return res.json({
        success: true,
        order
    })
})

export const assignRiderToOrder = TryCatch(async (req: AuthenticatedRequest, res) => {
    if(req.headers["x-internal-key"] !== process.env.INTERNAL_SERVICE_KEY){
        return res.status(403).json({
            message: "Forbidden"
        })
    }

    const {orderId,riderId,riderName,riderPhone} = req.body

    const order = await Order.findById(orderId)
    if(order?.riderId != null){
        return res.status(400).json({
            message: "Rider already assigned to this order"
        })
    }
    const orderUpdated = await Order.findOneAndUpdate({ _id: orderId,riderId:null }, {
        riderId,
        riderName,
        riderPhone
    }, { new: true })

    //for rider
    await axios.post(`${process.env.REALTIME_SERVICE}/api/v1/internal/emit`, {
        event: "order:rider_assigned",
        room: `user:${order?.userId}`,
        payload: {
            order
        }
    }, {
        headers: {
            "x-internal-key": process.env.INTERNAL_SERVICE_KEY
        }
    })
    //for restaurant realtime update
    await axios.post(`${process.env.REALTIME_SERVICE}/api/v1/internal/emit`, {
        event: "order:rider_assigned",
        room: `restaurant:${order?.restaurantId}`,
        payload: {
            order
        }
    }, {
        headers: {
            "x-internal-key": process.env.INTERNAL_SERVICE_KEY
        }
    })

    res.json({
        success: true,
        message: "Rider assigned to order successfully",
        order:orderUpdated
    })

})

export const getCurrentOrderForRder = TryCatch(async (req: AuthenticatedRequest, res) => {   
    if(req.headers["x-internal-key"] !== process.env.INTERNAL_SERVICE_KEY) {
        return res.status(403).json({
            message: "Forbidden"
        })
    }

    const {riderId} = req.query

    if(!riderId) {
        return res.status(400).json({
            message: "RiderId is required"
        })
    }

    const order = await Order.findOne({
        riderId,
        status: { $in: "delivered" },
        paymentStatus: "paid"
    }).populate<{ restaurantId: IRestaurant }>("restaurantId")

    if(!order) {
        return res.status(404).json({
            message: "No current order found for this rider"
        })
    }

    res.json(order)
})

export const updateOrderStatusRider = TryCatch(async (req: AuthenticatedRequest, res) => {
    if(req.headers["x-internal-key"] !== process.env.INTERNAL_SERVICE_KEY) {
        return res.status(403).json({
            message: "Forbidden"
        })
    }
    const orderId = req.body
    const order = await Order.findById(orderId)
    if(!order) {
        return res.status(404).json({
            message: "Order not found"
        })
    }
    if(order.status==="rider_assigned"){
        order.status = "picked_up"
    }
    await order.save()
    //for realtime update to restaurant
    await axios.post(`${process.env.REALTIME_SERVICE}/api/v1/internal/emit`, {
        event: "order:rider_assigned",
        room: `restaurant:${order.restaurantId}`,
    }, {
        headers: {
            "x-internal-key": process.env.INTERNAL_SERVICE_KEY
        }
    })
    //for realtime update to user/customer
    await axios.post(`${process.env.REALTIME_SERVICE}/api/v1/internal/emit`, {
        event: "order:rider_assigned",
        room: `user:${order?.userId}`,
        payload: {
            order
        }
    }, {
        headers: {
            "x-internal-key": process.env.INTERNAL_SERVICE_KEY
        }
    })
    res.json({
        message: "Order status updated successfully",
    })

    if(order.status==="picked_up"){
        order.status = "delivered"
    }
    await order.save()
    //for realtime update to restaurant
    await axios.post(`${process.env.REALTIME_SERVICE}/api/v1/internal/emit`, {
        event: "order:rider_assigned",
        room: `restaurant:${order.restaurantId}`,
    }, {
        headers: {
            "x-internal-key": process.env.INTERNAL_SERVICE_KEY
        }
    })
    //for realtime update to user/customer
    await axios.post(`${process.env.REALTIME_SERVICE}/api/v1/internal/emit`, {
        event: "order:rider_assigned",
        room: `user:${order?.userId}`,
        payload: {
            order
        }
    }, {
        headers: {
            "x-internal-key": process.env.INTERNAL_SERVICE_KEY
        }
    })
    res.json({
        message: "Order status updated successfully",
    })
})
