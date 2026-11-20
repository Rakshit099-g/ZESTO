import { AuthenticatedRequest } from "../middleware/isAuth.js";
import TryCatch from "../middleware/trycatch.js";
import Address from "../models/Address.js";
import Cart from "../models/Cart.js";
import { IMenuItem } from "../models/MenuItems.js";
import Order from "../models/Order.js";
import Restaurant, { IRestaurant } from "../models/Restaurant.js";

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

