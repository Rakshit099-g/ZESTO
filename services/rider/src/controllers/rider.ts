import axios from "axios"
import getBuffer from "../config/datauri.js"
import { AuthenticatedRequest } from "../middleware/isAuth.js"
import TryCatch from "../middleware/trycatch.js"
import { Rider } from "../model/Rider.js"

export const addRiderProfile = TryCatch(async (req: AuthenticatedRequest, res) => {
    const user = req.user
    if (!user) {
        return res.status(401).json({
            message: "Unauthorised"
        })
    }

    if (user.role !== "rider") {
        return res.status(403).json({
            message: "only riders can create rider profile"
        })
    }

    const file = req.file

    if (!file) {
        return res.status(400).json({
            message: "Rider image is not uploaded"
        })
    }

    const fileBuffer = getBuffer(file)
    if (!fileBuffer?.content) {
        return res.status(500).json({
            message: "Failed to generate the image Buffer"
        })
    }

    const { data: uploadResult } = await axios.post(`${process.env.UTILS_SERVICE}/api/upload`,
        {
            buffer: fileBuffer.content
        }
    )

    const { adharNumber, phoneNumber, drivingLicenseNumber, latitude, longitude } = req.body

    if (!adharNumber || !phoneNumber || !drivingLicenseNumber || !latitude || !longitude) {
        return res.status(400).json({
            message: "All fields are required"
        })
    }

    const existingProfile = await Rider.findOne({ userId: user._id })
    if (existingProfile) {
        return res.status(400).json({
            message: "Rider profile already exists"
        })
    }

    const riderProfile = await Rider.create({
        userId: user._id,
        picture: uploadResult.url,
        adharNumber,
        phoneNumber,
        drivingLicenseNumber,
        location: {
            type: "Point",
            coordinates: [longitude, latitude]
        },
        isVerified: false,
        isAvailable: false,
    })

    return res.status(201).json({
        message: "Rider profile created successfully",
        riderProfile,
    })
})

export const fetchMyProfile = TryCatch(async (req: AuthenticatedRequest, res) => {
    const user = req.user
    if (!user) {
        return res.status(401).json({
            message: "Unauthorised"
        })
    }

    if (user.role !== "rider") {
        return res.status(403).json({
            message: "only riders can create rider profile"
        })
    }

    const account = await Rider.findOne({ userId: user._id })
    if (!account) {
        return res.status(404).json({
            message: "Rider profile not found"
        })
    }

    return res.status(200).json({
        message: "Rider profile fetched successfully",
        account
    })
})

export const toggleRiderAvailability = TryCatch(async (req: AuthenticatedRequest, res) => {
    const user = req.user
    if (!user) {
        return res.status(401).json({
            message: "Unauthorised"
        })
    }

    if (user.role !== "rider") {
        return res.status(403).json({
            message: "only riders can toggle availability"
        })
    }

    const { isAvailable, latitude, longitude } = req.body
    if (typeof isAvailable !== "boolean") {
        return res.status(400).json({
            message: "isAvailable must be a boolean"
        })
    }

    if (latitude === undefined || longitude === undefined) {
        return res.status(400).json({
            message: "location is required"
        })
    }

    const rider = await Rider.findOne({ userId: user._id })
    if (!rider) {
        return res.status(404).json({
            message: "Rider profile not found"
        })
    }

    if (isAvailable && !rider.isVerified) {
        return res.status(400).json({
            message: "Rider is not verified"
        })
    }

    rider.isAvailable = isAvailable

    rider.location = {
        type: "Point",
        coordinates: [longitude, latitude]
    }

    rider.lastActiveAt = new Date()


    await rider.save()

    return res.status(200).json({
        message: isAvailable ? "Rider is now online" : "Rider is now offline",
        rider
    })
})

export const acceptOrder = TryCatch(async (req: AuthenticatedRequest, res) => {
    const riderUserId = req.user?._id
    const { orderId } = req.params
    if (!riderUserId) {
        return res.status(401).json({
            message: "Unauthorised.Please Login"
        })
    }
    const rider = await Rider.findOne({ userId: riderUserId, isAvailable: true })
    if (!rider) {
        return res.status(403).json({
            message: "Rider is not available to accept orders"
        })
    }
    try {
        const { data } = await axios.put(`${process.env.RESTAURANT_SERVICE}/api/order/assign/rider`, {
            orderId,
            riderId: rider._id.toString(),
            riderUserId: riderUserId.toString(),
            riderName: rider.picture,
            riderPhoneNumber: rider.phoneNumber
        }, {
            headers: {
                "x-internal-key": process.env.INTERNAL_SERVICE_KEY,
            },
        })
        if (data.success) {
            const riderDetails = await Rider.findOneAndUpdate({ userId: riderUserId, isAvailable: true }, {
                isAvailable: false,
            }, { new: true })
        }

        res.json({ message: "Order accepted successfully" })
    } catch (error) {
        res.status(400).json({
            message: "order already taken",
        })
    }

})

export const fetchMyCurrentOrder = TryCatch(async (req: AuthenticatedRequest, res) => {
    const riderUserId = req.user?._id
    if (!riderUserId) {
        return res.status(401).json({
            message: "Unauthorised.Please Login"
        })
    }
    const rider = await Rider.findOne({ userId: riderUserId, isAvailable: true })
    if (!rider) {
        return res.status(403).json({
            message: "Rider is not available to accept orders"
        })
    }
    try{
        const { data } = await axios.get(`${process.env.RESTAURANT_SERVICE}/api/order/current/rider}?riderId=${rider._id}`,{
            headers:{
                "x-internal-key": process.env.INTERNAL_SERVICE_KEY,
            }
        })
        res.json({
            order: data
        })

    } catch (error) {
        res.status(500).json({
            message: "Internal server error while fetching current order",
        })
    }

})

export const updateOrderStatus  = TryCatch(async (req: AuthenticatedRequest, res) => {
    const userId = req.user?._id
    if (!userId) {
        return res.status(401).json({
            message: "Unauthorised.Please Login"
        })
    }

    const rider = await Rider.findOne({ userId: userId})
    if(!rider) {
        return res.status(404).json({
            message: "Rider profile not found!!Please Login"
        })
    }

    const { orderId } = req.params

    try {
        const { data } = await axios.put(`${process.env.RESTAURANT_SERVICE}/api/order/update/rider`, {
            orderId,
        }, {
            headers: {
                "x-internal-key": process.env.INTERNAL_SERVICE_KEY,
            },
        })
        res.json({ message: data.message })
    }catch (error) {
        res.status(500).json({
            message: "Internal server error!! Failed to update order status",
        })
    }
})